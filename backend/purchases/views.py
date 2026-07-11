"""
API views for the Purchases module.
Handles Supplier CRUD and PurchaseOrder lifecycle.
"""

import logging
logger = logging.getLogger(__name__)

from rest_framework import (
    generics, status, filters, views
)
from rest_framework.response import Response
from django.db import transaction
from django.db.models import Sum, Count, F, DecimalField, Q, Value
from django.db.models.functions import Coalesce
from django.utils import timezone
from core.decorators import PermissionRequiredMixin

from .models import Supplier, PurchaseOrder, PurchaseOrderItem, PurchaseRequisition, PurchaseRequisitionItem
from .serializers import (
    SupplierListSerializer,
    SupplierCreateSerializer,
    SupplierUpdateSerializer,
    SupplierDetailSerializer,
    PurchaseOrderListSerializer,
    PurchaseOrderDetailSerializer,
    CreatePurchaseOrderSerializer,
    ChangePurchaseOrderStatusSerializer,
    PurchaseStatsSerializer,
    PurchaseRequisitionListSerializer,
    PurchaseRequisitionCreateSerializer,
    PurchaseRequisitionDetailSerializer,
    PurchaseRequisitionApproveSerializer,
)


# =============================================
# Supplier Views
# =============================================

class SupplierListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List suppliers. POST: Create supplier (admin/purchasing)."""
    permission_module = 'purchases'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'name_en', 'email', 'phone']
    ordering_fields = ['name', 'created_at', 'email']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return SupplierCreateSerializer
        return SupplierListSerializer

    def get_queryset(self):
        queryset = Supplier.objects.annotate(
            orders_count=Count('orders', filter=Q(orders__status__in=('draft', 'confirmed', 'partial', 'received'))),
            total_purchases=Coalesce(
                Sum('orders__total_amount', filter=Q(orders__status__in=('confirmed', 'partial', 'received'))),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            ),
        )
        show_deleted = self.request.query_params.get('show_deleted')
        if show_deleted and show_deleted.lower() == 'true':
            return Supplier.all_objects.annotate(
                orders_count=Count('orders', filter=Q(orders__status__in=('draft', 'confirmed', 'partial', 'received'))),
                total_purchases=Coalesce(
                    Sum('orders__total_amount', filter=Q(orders__status__in=('confirmed', 'partial', 'received'))),
                    Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
                ),
            ) if hasattr(Supplier, 'all_objects') else queryset
        return queryset.filter(is_active=True)

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        supplier = serializer.save()
        return Response({
            'message': 'تم إضافة المورد بنجاح',
            'supplier': SupplierDetailSerializer(supplier).data,
        }, status=status.HTTP_201_CREATED)


class SupplierDetailView(PermissionRequiredMixin, generics.RetrieveUpdateAPIView):
    """GET: Supplier details. PATCH: Update supplier (admin/purchasing)."""
    permission_module = 'purchases'
    permission_action = {'get': 'view', 'put': 'edit', 'patch': 'edit'}

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return SupplierUpdateSerializer
        return SupplierDetailSerializer

    def get_queryset(self):
        return Supplier.objects.annotate(
            orders_count=Count('orders', filter=Q(orders__status__in=('draft', 'confirmed', 'partial', 'received'))),
            total_purchases=Coalesce(
                Sum('orders__total_amount', filter=Q(orders__status__in=('confirmed', 'partial', 'received'))),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            ),
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        supplier = serializer.save()
        return Response({
            'message': 'تم تحديث بيانات المورد بنجاح',
            'supplier': SupplierDetailSerializer(supplier).data,
        })


class SupplierSoftDeleteView(PermissionRequiredMixin, views.APIView):
    """DELETE: Soft-delete a supplier (admin only)."""
    permission_module = 'purchases'
    permission_action = 'delete'


    def delete(self, request, pk):
        try:
            supplier = Supplier.objects.get(pk=pk)
        except Supplier.DoesNotExist:
            return Response(
                {'error': 'المورد غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )
        supplier.soft_delete()
        return Response({'message': 'تم حذف المورد بنجاح'})


class SupplierRestoreView(PermissionRequiredMixin, views.APIView):
    """POST: Restore a soft-deleted supplier (admin only)."""
    permission_module = 'purchases'
    permission_action = 'edit'


    def post(self, request, pk):
        manager = Supplier.all_objects if hasattr(Supplier, 'all_objects') else Supplier.objects
        try:
            supplier = manager.get(pk=pk)
        except Supplier.DoesNotExist:
            return Response(
                {'error': 'المورد غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )
        supplier.restore()
        return Response({
            'message': 'تم استعادة المورد بنجاح',
            'supplier': SupplierDetailSerializer(supplier).data,
        })


# =============================================
# PurchaseOrder Views
# =============================================

class PurchaseOrderListView(PermissionRequiredMixin, generics.ListAPIView):
    """GET: List all purchase orders with filtering."""
    permission_module = 'purchases'
    permission_action = 'view'

    serializer_class = PurchaseOrderListSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['order_number', 'supplier__name', 'notes']
    ordering_fields = ['order_number', 'order_date', 'total_amount', 'status', 'created_at']
    ordering = ['-created_at']

    def get_queryset(self):
        queryset = PurchaseOrder.objects.select_related('supplier', 'created_by').annotate(
            items_count=Count('items'),
        )
        # Filter by status
        status_param = self.request.query_params.get('status')
        if status_param:
            queryset = queryset.filter(status=status_param)
        # Filter by supplier
        supplier_param = self.request.query_params.get('supplier')
        if supplier_param:
            queryset = queryset.filter(supplier_id=supplier_param)
        # Filter by date range
        date_from = self.request.query_params.get('date_from')
        date_to = self.request.query_params.get('date_to')
        if date_from:
            queryset = queryset.filter(order_date__gte=date_from)
        if date_to:
            queryset = queryset.filter(order_date__lte=date_to)
        return queryset


class PurchaseOrderDetailView(PermissionRequiredMixin, generics.RetrieveAPIView):
    """GET: Detailed view of a single order with items."""
    permission_module = 'purchases'
    permission_action = 'view'

    serializer_class = PurchaseOrderDetailSerializer

    def get_queryset(self):
        return PurchaseOrder.objects.select_related('supplier', 'created_by')


class PurchaseOrderCreateView(PermissionRequiredMixin, generics.CreateAPIView):
    """POST: Create a new purchase order with items."""
    permission_module = 'purchases'
    permission_action = 'create'

    serializer_class = CreatePurchaseOrderSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        return Response({
            'message': 'تم إنشاء أمر الشراء بنجاح',
            'order': PurchaseOrderDetailSerializer(order).data,
        }, status=status.HTTP_201_CREATED)


class PurchaseOrderUpdateView(PermissionRequiredMixin, generics.UpdateAPIView):
    """PUT/PATCH: Update a draft purchase order."""
    permission_module = 'purchases'
    permission_action = 'edit'

    serializer_class = CreatePurchaseOrderSerializer

    def get_queryset(self):
        return PurchaseOrder.objects.filter(status='draft')

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()

        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)

        # Only delete and recreate items if they were explicitly provided
        _sentinel = object()
        items_data = serializer.validated_data.pop('items', _sentinel)
        has_items = items_data is not _sentinel

        for attr, value in serializer.validated_data.items():
            setattr(instance, attr, value)

        # Delete old items before creating new ones
        if has_items:
            instance.items.all().delete()
            for item_data in items_data:
                PurchaseOrderItem.objects.create(
                    order=instance,
                    product_name=item_data.get('product_name', ''),
                    quantity=item_data['quantity'],
                    unit_price=item_data.get('unit_price', 0),
                )

        instance.save()
        if has_items:
            instance.calculate_total()
        return Response({
            'message': 'تم تحديث أمر الشراء بنجاح',
            'order': PurchaseOrderDetailSerializer(instance).data,
        })


class PurchaseOrderDeleteView(PermissionRequiredMixin, views.APIView):
    """DELETE: Delete a draft purchase order (admin/purchasing only)."""
    permission_module = 'purchases'
    permission_action = 'delete'


    def delete(self, request, pk):
        try:
            order = PurchaseOrder.objects.get(pk=pk)
        except PurchaseOrder.DoesNotExist:
            return Response(
                {'error': 'أمر الشراء غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )
        if order.status != 'draft':
            return Response(
                {'error': 'يمكن حذف الأوامر في حالة "مسودة" فقط'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        order.delete()
        return Response({'message': 'تم حذف أمر الشراء بنجاح'})


class PurchaseOrderStatusView(PermissionRequiredMixin, views.APIView):
    """POST: Change order status (confirm/receive/partial/cancel)."""
    permission_module = 'purchases'
    permission_action = 'edit'


    def post(self, request, pk):
        """Change the status of a purchase order."""
        try:
            order = PurchaseOrder.objects.select_related('supplier', 'created_by').get(pk=pk)
        except PurchaseOrder.DoesNotExist:
            return Response(
                {'error': 'أمر الشراء غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = ChangePurchaseOrderStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data['status']

        try:
            with transaction.atomic():
                order.change_status(new_status)
                if new_status == 'confirmed':
                    from accounting.views import create_purchase_journal_entry
                    create_purchase_journal_entry(order)
                elif new_status == 'cancelled':
                    from accounting.views import cancel_purchase_journal_entry
                    cancel_purchase_journal_entry(order)
        except ValueError as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({
            'message': f'تم تغيير حالة الأمر إلى "{order.get_status_display()}"',
            'order': PurchaseOrderDetailSerializer(order).data,
        })


class PurchaseStatsView(PermissionRequiredMixin, generics.GenericAPIView):
    """GET: Purchase statistics for dashboard."""
    permission_module = 'purchases'
    permission_action = 'view'

    serializer_class = PurchaseStatsSerializer

    def get(self, request):
        today = timezone.now().date()
        this_month = today.replace(day=1)

        active_orders = PurchaseOrder.objects.filter(status__in=('draft', 'confirmed', 'partial', 'received'))
        completed_orders = active_orders.filter(status__in=('confirmed', 'partial', 'received'))

        stats = {
            'total_orders': active_orders.count(),
            'pending_orders': active_orders.filter(status='draft').count(),
            'confirmed_orders': completed_orders.count(),
            'total_purchases': completed_orders.aggregate(
                total=Coalesce(Sum('total_amount'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2))
            )['total'],
            'today_purchases': completed_orders.filter(order_date=today).aggregate(
                total=Coalesce(Sum('total_amount'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2))
            )['total'],
            'this_month_purchases': completed_orders.filter(order_date__gte=this_month).aggregate(
                total=Coalesce(Sum('total_amount'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2))
            )['total'],
            'total_suppliers': Supplier.objects.filter(is_active=True).count(),
        }

        serializer = self.get_serializer(stats)
        return Response(serializer.data)


# =============================================
# Excel Export Views
# =============================================

class SupplierExportView(PermissionRequiredMixin, views.APIView):
    """GET: Export suppliers to Excel."""
    permission_module = 'purchases'
    permission_action = 'export'


    def get(self, request):
        from core.utils import export_to_excel
        queryset = Supplier.objects.filter(is_active=True)
        columns = [
            ('name', 'اسم المورد', 30),
            ('contact_person', 'جهة الاتصال', 25),
            ('email', 'البريد الإلكتروني', 30),
            ('phone', 'الهاتف', 15),
            ('address', 'العنوان', 35),
            ('tax_number', 'الرقم الضريبي', 20),
            ('balance', 'الرصيد', 15),
            ('is_active', 'نشط', 10),
        ]
        data = []
        for s in queryset:
            data.append({
                'name': s.name,
                'contact_person': s.contact_person or '',
                'email': s.email or '',
                'phone': s.phone or '',
                'address': s.address or '',
                'tax_number': s.tax_number or '',
                'balance': str(s.balance),
                'is_active': s.is_active,
            })
        return export_to_excel(data, columns, 'الموردون', 'suppliers.xlsx')


class PurchaseOrderExportView(PermissionRequiredMixin, views.APIView):
    """GET: Export purchase orders to Excel."""
    permission_module = 'purchases'
    permission_action = 'export'

    MAX_EXPORT_ROWS = 10000

    def get(self, request):
        from core.utils import export_to_excel
        queryset = PurchaseOrder.objects.select_related('supplier', 'created_by')[:self.MAX_EXPORT_ROWS]
        columns = [
            ('order_number', 'رقم الأمر', 20),
            ('supplier', 'المورد', 25),
            ('status', 'الحالة', 15),
            ('order_date', 'تاريخ الأمر', 15),
            ('expected_date', 'تاريخ الاستلام المتوقع', 20),
            ('total_amount', 'الإجمالي', 15),
            ('notes', 'ملاحظات', 30),
            ('created_at', 'تاريخ الإنشاء', 20),
        ]
        data = []
        for o in queryset:
            data.append({
                'order_number': o.order_number,
                'supplier': o.supplier.name if o.supplier else '',
                'status': o.get_status_display(),
                'order_date': str(o.order_date) if o.order_date else '',
                'expected_date': str(o.expected_date) if o.expected_date else '',
                'total_amount': str(o.total_amount),
                'notes': o.notes or '',
                'created_at': str(o.created_at.strftime('%Y-%m-%d %H:%M')) if o.created_at else '',
            })
        return export_to_excel(data, columns, 'أوامر الشراء', 'purchase_orders.xlsx')


# =============================================
# Purchase Requisition Views
# =============================================

class PurchaseRequisitionListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: عرض قائمة طلبات الشراء. POST: إنشاء طلب شراء جديد."""
    permission_module = 'purchases'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['requisition_number', 'title', 'notes']
    ordering_fields = ['requisition_number', 'title', 'priority', 'status', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return PurchaseRequisitionCreateSerializer
        return PurchaseRequisitionListSerializer

    def get_queryset(self):
        queryset = PurchaseRequisition.objects.select_related('requested_by', 'department').annotate(
            items_count=Count('items'),
            total_value=Coalesce(Sum('items__subtotal'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)),
        )
        # تصفية حسب الحالة
        req_status = self.request.query_params.get('status')
        if req_status:
            queryset = queryset.filter(status=req_status)
        # تصفية حسب الأولوية
        priority = self.request.query_params.get('priority')
        if priority:
            queryset = queryset.filter(priority=priority)
        # تصفية حسب القسم
        department = self.request.query_params.get('department')
        if department:
            queryset = queryset.filter(department_id=department)
        # تصفية حسب طالب الطلب
        requested_by = self.request.query_params.get('requested_by')
        if requested_by:
            queryset = queryset.filter(requested_by_id=requested_by)
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        requisition = serializer.save()
        return Response({
            'message': 'تم إنشاء طلب الشراء بنجاح',
            'requisition': PurchaseRequisitionDetailSerializer(requisition).data,
        }, status=status.HTTP_201_CREATED)


class PurchaseRequisitionDetailView(PermissionRequiredMixin, generics.RetrieveAPIView):
    """GET: تفاصيل طلب الشراء مع البندود."""
    permission_module = 'purchases'
    permission_action = 'view'

    serializer_class = PurchaseRequisitionDetailSerializer

    def get_queryset(self):
        return PurchaseRequisition.objects.select_related(
            'requested_by', 'approved_by', 'department'
        )


class PurchaseRequisitionApproveView(PermissionRequiredMixin, views.APIView):
    """POST: الموافقة أو الرفض على طلب شراء (للمسؤولين فقط)."""
    permission_module = 'purchases'
    permission_action = 'approve'


    def post(self, request, pk):
        try:
            requisition = PurchaseRequisition.objects.select_related(
                'requested_by', 'approved_by', 'department'
            ).get(pk=pk)
        except PurchaseRequisition.DoesNotExist:
            return Response(
                {'error': 'طلب الشراء غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if requisition.status != 'pending_approval':
            return Response(
                {'error': 'يمكن الموافقة أو الرفض فقط على الطلبات في حالة "بانتظار الموافقة"'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = PurchaseRequisitionApproveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        action = serializer.validated_data['action']
        rejection_reason = serializer.validated_data.get('rejection_reason', '')

        if action == 'approve':
            requisition.status = 'approved'
            requisition.approved_by = request.user
            requisition.approved_at = timezone.now()
            requisition.save()
        elif action == 'reject':
            requisition.status = 'rejected'
            requisition.approved_by = request.user
            requisition.approved_at = timezone.now()
            requisition.rejection_reason = rejection_reason
            requisition.save()

        return Response({
            'message': f'تم {"الموافقة" if action == "approve" else "الرفض"} على طلب الشراء بنجاح',
            'requisition': PurchaseRequisitionDetailSerializer(requisition).data,
        })


class PurchaseRequisitionConvertView(PermissionRequiredMixin, views.APIView):
    """POST: تحويل طلب شراء معتمد إلى أمر شراء (للمسؤولين فقط)."""
    permission_module = 'purchases'
    permission_action = 'create'


    @transaction.atomic
    def post(self, request, pk):
        try:
            requisition = PurchaseRequisition.objects.select_related(
                'requested_by', 'department'
            ).get(pk=pk)
        except PurchaseRequisition.DoesNotExist:
            return Response(
                {'error': 'طلب الشراء غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if requisition.status != 'approved':
            return Response(
                {'error': 'يمكن تحويل الطلبات المعتمدة فقط إلى أوامر شراء'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # التحقق من وجود مورد
        supplier_id = request.data.get('supplier')
        if not supplier_id:
            return Response(
                {'error': 'يجب تحديد المورد (supplier)'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            supplier = Supplier.objects.get(pk=supplier_id, is_active=True)
        except Supplier.DoesNotExist:
            return Response(
                {'error': 'المورد غير موجود أو غير نشط'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # إنشاء أمر شراء من البندود
        order = PurchaseOrder.objects.create(
            supplier=supplier,
            expected_date=requisition.required_date,
            notes=f'تم التحويل من طلب شراء: {requisition.requisition_number}\n{requisition.notes}',
            created_by=request.user,
        )

        for item in requisition.items.all():
            PurchaseOrderItem.objects.create(
                order=order,
                product_name=item.product_name,
                quantity=item.quantity,
                unit_price=item.unit_price,
            )

        order.calculate_total()

        # تحديث حالة الطلب
        requisition.status = 'converted_to_po'
        requisition.save(update_fields=['status', 'updated_at'])

        return Response({
            'message': 'تم تحويل طلب الشراء إلى أمر شراء بنجاح',
            'order': PurchaseOrderDetailSerializer(order).data,
            'requisition': PurchaseRequisitionDetailSerializer(requisition).data,
        }, status=status.HTTP_201_CREATED)


class PurchaseRequisitionDeleteView(PermissionRequiredMixin, views.APIView):
    """DELETE: حذف طلب شراء في حالة المسودة (للمسؤولين فقط)."""
    permission_module = 'purchases'
    permission_action = 'delete'


    def delete(self, request, pk):
        try:
            requisition = PurchaseRequisition.objects.get(pk=pk)
        except PurchaseRequisition.DoesNotExist:
            return Response(
                {'error': 'طلب الشراء غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if requisition.status != 'draft':
            return Response(
                {'error': 'يمكن حذف الطلبات في حالة "مسودة" فقط'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        requisition.delete()
        return Response({'message': 'تم حذف طلب الشراء بنجاح'})
