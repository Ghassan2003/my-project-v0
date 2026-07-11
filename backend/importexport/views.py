"""
API views for the Import/Export module.
Handles ImportOrders, ImportItems, ExportOrders, ExportItems,
CustomsDeclarations, stats, status changes, and export.
"""

import logging

from decimal import Decimal

from django.core.cache import cache
from rest_framework import (
    generics, status, permissions, filters, views,
)
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from django.db.models import Sum, Count, F, DecimalField, Q, Value
from django.db.models.functions import Coalesce
from django.utils import timezone
from django.http import HttpResponse

from .models import (
    ImportOrder,
    ImportItem,
    ExportOrder,
    ExportItem,
    CustomsDeclaration,
)
from .serializers import (
    ImportOrderListSerializer,
    ImportOrderCreateSerializer,
    ImportOrderDetailSerializer,
    ImportItemListSerializer,
    ImportItemCreateSerializer,
    ExportOrderListSerializer,
    ExportOrderCreateSerializer,
    ExportOrderDetailSerializer,
    ExportItemListSerializer,
    ExportItemCreateSerializer,
    CustomsDeclarationListSerializer,
    CustomsDeclarationCreateSerializer,
    CustomsDeclarationChangeStatusSerializer,
    ImportExportStatsSerializer,
    ImportChangeStatusSerializer,
    ExportChangeStatusSerializer,
)
from users.permissions import user_has_module_permission
from core.decorators import PermissionRequiredMixin

logger = logging.getLogger(__name__)

# Cache key and TTL for stats
_STATS_CACHE_KEY = 'importexport_dashboard_stats'
_STATS_CACHE_TTL = 60  # seconds


# =============================================
# Import/Export Stats View (cached)
# =============================================

class ImportExportStatsView(PermissionRequiredMixin, views.APIView):
    """GET: Import/Export statistics for dashboard. Cached for 60s."""

    permission_module = 'importexport'
    permission_action = 'view'

    def get(self, request):
        # Try cache first
        cached = cache.get(_STATS_CACHE_KEY)
        if cached is not None:
            return Response(cached)

        # Build stats with minimized queries (3 queries instead of 9)
        active_import_statuses = ('draft', 'submitted', 'customs', 'transit', 'warehouse')
        active_export_statuses = ('draft', 'confirmed', 'packed', 'customs', 'shipped')
        pending_customs_statuses = ('draft', 'submitted', 'hold')

        # Query 1: Import orders aggregation (count + sum in one query)
        import_agg = ImportOrder.objects.aggregate(
            total=Count('id'),
            active=Count('id', filter=Q(status__in=active_import_statuses)),
            total_value=Coalesce(Sum('total_amount'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)),
            total_landed_cost=Coalesce(Sum('total_landed_cost'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)),
            total_customs_duties=Coalesce(Sum('customs_duties'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)),
        )

        # Query 2: Export orders aggregation (count + sum in one query)
        export_agg = ExportOrder.objects.aggregate(
            total=Count('id'),
            active=Count('id', filter=Q(status__in=active_export_statuses)),
            total_value=Coalesce(Sum('total_amount'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)),
        )

        # Query 3: Customs declarations aggregation
        customs_agg = CustomsDeclaration.objects.aggregate(
            total=Count('id'),
            pending=Count('id', filter=Q(status__in=pending_customs_statuses)),
        )

        stats = {
            'total_import_orders': import_agg['total'],
            'active_import_orders': import_agg['active'],
            'total_export_orders': export_agg['total'],
            'active_export_orders': export_agg['active'],
            'total_customs_declarations': customs_agg['total'],
            'pending_customs': customs_agg['pending'],
            'total_import_value': import_agg['total_value'],
            'total_export_value': export_agg['total_value'],
            'total_landed_cost': import_agg['total_landed_cost'],
            'total_customs_duties': import_agg['total_customs_duties'],
        }

        serializer = ImportExportStatsSerializer(stats)
        response_data = serializer.data

        # Cache the serialized result
        try:
            cache.set(_STATS_CACHE_KEY, response_data, timeout=_STATS_CACHE_TTL)
        except Exception:
            logger.warning('Failed to cache import/export stats', exc_info=True)

        return Response(response_data)


# =============================================
# Import Order Views
# =============================================

class ImportOrderListView(PermissionRequiredMixin, generics.ListAPIView):
    """GET: List import orders with filtering."""

    permission_module = 'importexport'
    permission_action = 'view'

    serializer_class = ImportOrderListSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['order_number', 'supplier__name', 'port_of_entry', 'country_of_origin']
    ordering_fields = ['order_number', 'order_date', 'status', 'total_amount', 'created_at']
    ordering = ['-order_date', '-created_at']

    def get_queryset(self):
        queryset = ImportOrder.objects.select_related('supplier', 'created_by')
        # Filter by status
        order_status = self.request.query_params.get('status')
        if order_status:
            queryset = queryset.filter(status=order_status)
        # Filter by supplier
        supplier = self.request.query_params.get('supplier')
        if supplier:
            queryset = queryset.filter(supplier_id=supplier)
        return queryset


class ImportOrderDetailView(PermissionRequiredMixin, generics.RetrieveAPIView):
    """GET: Import order details."""

    permission_module = 'importexport'
    permission_action = 'view'

    serializer_class = ImportOrderDetailSerializer

    def get_queryset(self):
        return ImportOrder.objects.select_related('supplier', 'created_by')


class ImportOrderCreateView(PermissionRequiredMixin, generics.CreateAPIView):
    """POST: Create import order (requires importexport create permission)."""

    permission_module = 'importexport'
    permission_action = 'create'

    serializer_class = ImportOrderCreateSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = serializer.save(created_by=request.user)

        # Recalculate landed cost
        order.recalculate()

        return Response({
            'message': 'تم إنشاء أمر الاستيراد بنجاح',
            'order': ImportOrderDetailSerializer(order).data,
        }, status=status.HTTP_201_CREATED)


class ImportOrderChangeStatusView(PermissionRequiredMixin, views.APIView):
    """POST: Change import order status."""

    permission_module = 'importexport'
    permission_action = 'edit'

    def post(self, request, pk):
        try:
            order = ImportOrder.objects.select_related('supplier').get(pk=pk)
        except ImportOrder.DoesNotExist:
            return Response(
                {'error': 'أمر الاستيراد غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = ImportChangeStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data['status']
        valid_statuses = [s[0] for s in ImportOrder.STATUS_CHOICES]

        if new_status not in valid_statuses:
            return Response(
                {'error': 'حالة غير صالحة'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        old_status = order.status
        order.status = new_status
        order.save()

        return Response({
            'message': f'تم تغيير حالة أمر الاستيراد من {order.get_status_display()} بنجاح',
            'order': ImportOrderDetailSerializer(order).data,
        })


# =============================================
# Import Item Views
# =============================================

class ImportItemListView(PermissionRequiredMixin, generics.ListAPIView):
    """GET: List import items with filtering."""

    permission_module = 'importexport'
    permission_action = 'view'

    serializer_class = ImportItemListSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['description', 'hs_code', 'product_name']
    ordering_fields = ['description', 'quantity', 'unit_price', 'total_price', 'created_at']
    ordering = ['id']

    def get_queryset(self):
        queryset = ImportItem.objects.select_related('import_order')
        # Filter by import_order
        import_order = self.request.query_params.get('import_order')
        if import_order:
            queryset = queryset.filter(import_order_id=import_order)
        return queryset


class ImportItemDetailView(PermissionRequiredMixin, generics.RetrieveAPIView):
    """GET: Import item details."""

    permission_module = 'importexport'
    permission_action = 'view'

    serializer_class = ImportItemListSerializer

    def get_queryset(self):
        return ImportItem.objects.select_related('import_order')


class ImportItemCreateView(PermissionRequiredMixin, generics.CreateAPIView):
    """POST: Create import item (requires importexport create permission)."""

    permission_module = 'importexport'
    permission_action = 'create'

    serializer_class = ImportItemCreateSerializer


# =============================================
# Export Order Views
# =============================================

class ExportOrderListView(PermissionRequiredMixin, generics.ListAPIView):
    """GET: List export orders with filtering."""

    permission_module = 'importexport'
    permission_action = 'view'

    serializer_class = ExportOrderListSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['order_number', 'customer__name', 'destination_country', 'destination_port']
    ordering_fields = ['order_number', 'order_date', 'status', 'total_amount', 'created_at']
    ordering = ['-order_date', '-created_at']

    def get_queryset(self):
        queryset = ExportOrder.objects.select_related('customer', 'created_by')
        # Filter by status
        order_status = self.request.query_params.get('status')
        if order_status:
            queryset = queryset.filter(status=order_status)
        # Filter by customer
        customer = self.request.query_params.get('customer')
        if customer:
            queryset = queryset.filter(customer_id=customer)
        return queryset


class ExportOrderDetailView(PermissionRequiredMixin, generics.RetrieveAPIView):
    """GET: Export order details."""

    permission_module = 'importexport'
    permission_action = 'view'

    serializer_class = ExportOrderDetailSerializer

    def get_queryset(self):
        return ExportOrder.objects.select_related('customer', 'created_by')


class ExportOrderCreateView(PermissionRequiredMixin, generics.CreateAPIView):
    """POST: Create export order (requires importexport create permission)."""

    permission_module = 'importexport'
    permission_action = 'create'

    serializer_class = ExportOrderCreateSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = serializer.save(created_by=request.user)

        return Response({
            'message': 'تم إنشاء أمر التصدير بنجاح',
            'order': ExportOrderDetailSerializer(order).data,
        }, status=status.HTTP_201_CREATED)


class ExportOrderChangeStatusView(PermissionRequiredMixin, views.APIView):
    """POST: Change export order status."""

    permission_module = 'importexport'
    permission_action = 'edit'

    def post(self, request, pk):
        try:
            order = ExportOrder.objects.select_related('customer').get(pk=pk)
        except ExportOrder.DoesNotExist:
            return Response(
                {'error': 'أمر التصدير غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = ExportChangeStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data['status']
        valid_statuses = [s[0] for s in ExportOrder.STATUS_CHOICES]

        if new_status not in valid_statuses:
            return Response(
                {'error': 'حالة غير صالحة'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        order.status = new_status
        order.save()

        return Response({
            'message': 'تم تغيير حالة أمر التصدير بنجاح',
            'order': ExportOrderDetailSerializer(order).data,
        })


# =============================================
# Export Item Views
# =============================================

class ExportItemListView(PermissionRequiredMixin, generics.ListAPIView):
    """GET: List export items with filtering."""

    permission_module = 'importexport'
    permission_action = 'view'

    serializer_class = ExportItemListSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['description', 'hs_code', 'product_name']
    ordering_fields = ['description', 'quantity', 'unit_price', 'total_price', 'created_at']
    ordering = ['id']

    def get_queryset(self):
        queryset = ExportItem.objects.select_related('export_order')
        # Filter by export_order
        export_order = self.request.query_params.get('export_order')
        if export_order:
            queryset = queryset.filter(export_order_id=export_order)
        return queryset


class ExportItemDetailView(PermissionRequiredMixin, generics.RetrieveAPIView):
    """GET: Export item details."""

    permission_module = 'importexport'
    permission_action = 'view'

    serializer_class = ExportItemListSerializer

    def get_queryset(self):
        return ExportItem.objects.select_related('export_order')


class ExportItemCreateView(PermissionRequiredMixin, generics.CreateAPIView):
    """POST: Create export item (requires importexport create permission)."""

    permission_module = 'importexport'
    permission_action = 'create'

    serializer_class = ExportItemCreateSerializer


# =============================================
# Customs Declaration Views
# =============================================

class CustomsDeclarationListView(PermissionRequiredMixin, generics.ListAPIView):
    """GET: List customs declarations with filtering."""

    permission_module = 'importexport'
    permission_action = 'view'

    serializer_class = CustomsDeclarationListSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['declaration_number', 'import_order__order_number', 'export_order__order_number']
    ordering_fields = ['declaration_number', 'declaration_type', 'status', 'declared_value', 'created_at']
    ordering = ['-created_at']

    def get_queryset(self):
        queryset = CustomsDeclaration.objects.select_related(
            'import_order', 'export_order', 'created_by'
        )
        # Filter by status
        decl_status = self.request.query_params.get('status')
        if decl_status:
            queryset = queryset.filter(status=decl_status)
        # Filter by declaration type
        decl_type = self.request.query_params.get('declaration_type')
        if decl_type:
            queryset = queryset.filter(declaration_type=decl_type)
        return queryset


class CustomsDeclarationDetailView(PermissionRequiredMixin, generics.RetrieveAPIView):
    """GET: Customs declaration details."""

    permission_module = 'importexport'
    permission_action = 'view'

    serializer_class = CustomsDeclarationListSerializer

    def get_queryset(self):
        return CustomsDeclaration.objects.select_related(
            'import_order', 'export_order', 'created_by'
        )


class CustomsDeclarationCreateView(PermissionRequiredMixin, generics.CreateAPIView):
    """POST: Create customs declaration (requires importexport create permission)."""

    permission_module = 'importexport'
    permission_action = 'create'

    serializer_class = CustomsDeclarationCreateSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        declaration = serializer.save(created_by=request.user)

        return Response({
            'message': 'تم إنشاء الإقرار الجمركي بنجاح',
            'declaration': CustomsDeclarationListSerializer(declaration).data,
        }, status=status.HTTP_201_CREATED)


class CustomsDeclarationChangeStatusView(PermissionRequiredMixin, views.APIView):
    """POST: Change customs declaration status."""

    permission_module = 'importexport'
    permission_action = 'edit'

    def post(self, request, pk):
        try:
            declaration = CustomsDeclaration.objects.select_related(
                'import_order', 'export_order'
            ).get(pk=pk)
        except CustomsDeclaration.DoesNotExist:
            return Response(
                {'error': 'الإقرار الجمركي غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = CustomsDeclarationChangeStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data['status']
        old_status = declaration.status
        declaration.status = new_status

        # Set dates based on status change
        if new_status == 'submitted' and not declaration.submitted_date:
            declaration.submitted_date = timezone.now().date()
        if new_status == 'cleared' and not declaration.cleared_date:
            declaration.cleared_date = timezone.now().date()

        declaration.save()

        return Response({
            'message': 'تم تغيير حالة الإقرار الجمركي بنجاح',
            'declaration': CustomsDeclarationListSerializer(declaration).data,
        })


# =============================================
# Import/Export Export View
# =============================================

class ImportExportExportView(PermissionRequiredMixin, views.APIView):
    """GET: Export import/export data to Excel."""

    permission_module = 'importexport'
    permission_action = 'export'

    def get(self, request):
        from core.utils import export_to_excel

        export_type = request.query_params.get('type', 'import')

        if export_type == 'import':
            queryset = ImportOrder.objects.select_related('supplier').order_by('-order_date')
            columns = [
                ('order_number', 'رقم الأمر', 18),
                ('supplier_name', 'المورد', 25),
                ('order_date', 'تاريخ الأمر', 14),
                ('expected_arrival', 'تاريخ الوصول المتوقع', 16),
                ('actual_arrival', 'تاريخ الوصول الفعلي', 16),
                ('port_of_entry', 'ميناء الدخول', 20),
                ('country_of_origin', 'بلد المنشأ', 18),
                ('currency', 'العملة', 10),
                ('exchange_rate', 'سعر الصرف', 12),
                ('status_display', 'الحالة', 14),
                ('total_amount', 'إجمالي المبلغ', 16),
                ('customs_duties', 'الرسوم الجمركية', 16),
                ('shipping_cost', 'تكلفة الشحن', 14),
                ('insurance_cost', 'تكلفة التأمين', 14),
                ('other_costs', 'تكاليف أخرى', 14),
                ('total_landed_cost', 'التكلفة الواردة', 16),
            ]
            data = []
            for o in queryset:
                data.append({
                    'order_number': o.order_number,
                    'supplier_name': o.supplier.name if o.supplier else '',
                    'order_date': str(o.order_date),
                    'expected_arrival': str(o.expected_arrival) if o.expected_arrival else '',
                    'actual_arrival': str(o.actual_arrival) if o.actual_arrival else '',
                    'port_of_entry': o.port_of_entry,
                    'country_of_origin': o.country_of_origin,
                    'currency': o.currency,
                    'exchange_rate': str(o.exchange_rate),
                    'status_display': o.get_status_display(),
                    'total_amount': str(o.total_amount),
                    'customs_duties': str(o.customs_duties),
                    'shipping_cost': str(o.shipping_cost),
                    'insurance_cost': str(o.insurance_cost),
                    'other_costs': str(o.other_costs),
                    'total_landed_cost': str(o.total_landed_cost),
                })
            return export_to_excel(data, columns, 'أوامر الاستيراد', 'import_orders.xlsx')

        elif export_type == 'export':
            queryset = ExportOrder.objects.select_related('customer').order_by('-order_date')
            columns = [
                ('order_number', 'رقم الأمر', 18),
                ('customer_name', 'العميل', 25),
                ('order_date', 'تاريخ الأمر', 14),
                ('ship_date', 'تاريخ الشحن', 14),
                ('port_of_loading', 'ميناء التحميل', 20),
                ('destination_country', 'بلد الوجهة', 18),
                ('destination_port', 'ميناء الوجهة', 20),
                ('currency', 'العملة', 10),
                ('exchange_rate', 'سعر الصرف', 12),
                ('status_display', 'الحالة', 14),
                ('total_amount', 'إجمالي المبلغ', 16),
                ('shipping_terms', 'شروط الشحن', 16),
            ]
            data = []
            for o in queryset:
                data.append({
                    'order_number': o.order_number,
                    'customer_name': o.customer.name if o.customer else '',
                    'order_date': str(o.order_date),
                    'ship_date': str(o.ship_date) if o.ship_date else '',
                    'port_of_loading': o.port_of_loading,
                    'destination_country': o.destination_country,
                    'destination_port': o.destination_port,
                    'currency': o.currency,
                    'exchange_rate': str(o.exchange_rate),
                    'status_display': o.get_status_display(),
                    'total_amount': str(o.total_amount),
                    'shipping_terms': o.shipping_terms,
                })
            return export_to_excel(data, columns, 'أوامر التصدير', 'export_orders.xlsx')

        elif export_type == 'customs':
            queryset = CustomsDeclaration.objects.select_related(
                'import_order', 'export_order'
            ).order_by('-created_at')
            columns = [
                ('declaration_number', 'رقم الإقرار', 18),
                ('declaration_type_display', 'النوع', 12),
                ('related_order', 'الأمر المرتبط', 18),
                ('status_display', 'الحالة', 14),
                ('submitted_date', 'تاريخ التقديم', 14),
                ('cleared_date', 'تاريخ التخليص', 14),
                ('declared_value', 'القيمة المصرّح بها', 16),
                ('duties_amount', 'مبلغ الرسوم', 14),
                ('taxes_amount', 'مبلغ الضرائب', 14),
            ]
            data = []
            for d in queryset:
                data.append({
                    'declaration_number': d.declaration_number,
                    'declaration_type_display': d.get_declaration_type_display(),
                    'related_order': (
                        d.import_order.order_number if d.import_order
                        else d.export_order.order_number if d.export_order
                        else ''
                    ),
                    'status_display': d.get_status_display(),
                    'submitted_date': str(d.submitted_date) if d.submitted_date else '',
                    'cleared_date': str(d.cleared_date) if d.cleared_date else '',
                    'declared_value': str(d.declared_value),
                    'duties_amount': str(d.duties_amount),
                    'taxes_amount': str(d.taxes_amount),
                })
            return export_to_excel(data, columns, 'الإقرارات الجمركية', 'customs_declarations.xlsx')

        else:
            return Response(
                {'error': 'نوع التصدير غير صالح (import/export/customs)'},
                status=status.HTTP_400_BAD_REQUEST,
            )