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

from .models import Product, Customer, SalesOrder, SalesOrderItem, SalesReturn, DeliveryOrder
from .serializers import (
    ProductListSerializer,
    ProductCreateUpdateSerializer,
    ProductDetailSerializer,
    CustomerListSerializer,
    CustomerCreateSerializer,
    CustomerUpdateSerializer,
    CustomerDetailSerializer,
    SalesOrderListSerializer,
    SalesOrderDetailSerializer,
    CreateSalesOrderSerializer,
    ChangeOrderStatusSerializer,
    SalesStatsSerializer,
    SalesReturnListSerializer,
    SalesReturnCreateSerializer,
    SalesReturnDetailSerializer,
    SalesReturnProcessSerializer,
    DeliveryOrderListSerializer,
    DeliveryOrderCreateSerializer,
    DeliveryOrderDetailSerializer,
    DeliveryOrderStatusSerializer,
)
from core.decorators import PermissionRequiredMixin


# =============================================
# Product Views
# =============================================

class ProductListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List products. POST: Create product."""
    permission_module = 'sales'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'sku', 'description']
    ordering_fields = ['name', 'unit_price', 'created_at']
    ordering = ['-created_at']

    def get_queryset(self):
        return Product.objects.all()

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return ProductCreateUpdateSerializer
        return ProductListSerializer


class ProductDetailView(PermissionRequiredMixin, generics.RetrieveUpdateDestroyAPIView):
    """GET: Product detail. PUT/PATCH: Update. DELETE: Soft delete."""
    permission_module = 'sales'
    permission_action = {'get': 'view', 'put': 'edit', 'patch': 'edit', 'delete': 'delete'}

    def get_queryset(self):
        return Product.objects.all()

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return ProductCreateUpdateSerializer
        return ProductDetailSerializer

    def perform_destroy(self, instance):
        """Soft delete instead of hard delete."""
        instance.is_active = False
        instance.save(update_fields=['is_active', 'updated_at'])


# =============================================
# Customer Views
# =============================================

class CustomerListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List customers. POST: Create customer (admin/sales)."""

    permission_module = 'sales'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['name', 'email', 'phone']
    ordering_fields = ['name', 'created_at', 'email']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return CustomerCreateSerializer
        return CustomerListSerializer

    def get_queryset(self):
        show_deleted = self.request.query_params.get('show_deleted')
        if show_deleted and show_deleted.lower() == 'true':
            base = Customer.all_objects.all() if hasattr(Customer, 'all_objects') else Customer.objects.all()
        else:
            base = Customer.objects.filter(is_active=True)
        return base.annotate(
            orders_count=Count('orders', filter=Q(orders__status__in=['draft', 'confirmed', 'shipped', 'delivered']))
        )

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        customer = serializer.save()
        # Re-fetch with annotations so CustomerDetailSerializer has total_spent, etc.
        customer = Customer.objects.annotate(
            orders_count=Count('orders', filter=Q(orders__status__in=['draft', 'confirmed', 'shipped', 'delivered'])),
            total_spent=Coalesce(
                Sum('orders__total_amount', filter=Q(orders__status__in=['confirmed', 'shipped', 'delivered'])),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            )
        ).get(pk=customer.pk)
        return Response({
            'message': 'تم إضافة العميل بنجاح',
            'customer': CustomerDetailSerializer(customer).data,
        }, status=status.HTTP_201_CREATED)


class CustomerDetailView(PermissionRequiredMixin, generics.RetrieveUpdateAPIView):
    """GET: Customer details. PATCH: Update customer (admin/sales)."""

    permission_module = 'sales'
    permission_action = {'get': 'view', 'put': 'edit', 'patch': 'edit'}

    def get_serializer_class(self):
        if self.request.method in ('PUT', 'PATCH'):
            return CustomerUpdateSerializer
        return CustomerDetailSerializer

    def get_queryset(self):
        return Customer.objects.annotate(
            orders_count=Count('orders', filter=Q(orders__status__in=['draft', 'confirmed', 'shipped', 'delivered'])),
            total_spent=Coalesce(
                Sum('orders__total_amount', filter=Q(orders__status__in=['confirmed', 'shipped', 'delivered'])),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            )
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        customer = serializer.save()
        return Response({
            'message': 'تم تحديث بيانات العميل بنجاح',
            'customer': CustomerDetailSerializer(customer).data,
        })


class CustomerSoftDeleteView(PermissionRequiredMixin, views.APIView):
    """DELETE: Soft-delete a customer (admin only)."""

    permission_module = 'sales'
    permission_action = 'delete'

    def delete(self, request, pk):
        try:
            customer = Customer.objects.get(pk=pk)
        except Customer.DoesNotExist:
            return Response(
                {'error': 'العميل غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )
        customer.soft_delete()
        return Response({'message': 'تم حذف العميل بنجاح'})


# =============================================
# SalesOrder Views
# =============================================

class SalesOrderListView(PermissionRequiredMixin, generics.ListAPIView):
    """GET: List all sales orders with filtering."""

    permission_module = 'sales'
    permission_action = 'view'

    serializer_class = SalesOrderListSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['order_number', 'customer__name', 'notes']
    ordering_fields = ['order_number', 'order_date', 'total_amount', 'status', 'created_at']
    ordering = ['-created_at']

    def get_queryset(self):
        queryset = SalesOrder.objects.select_related('customer', 'created_by').annotate(
            items_count=Count('items')
        )
        # Filter by status
        status_param = self.request.query_params.get('status')
        if status_param:
            queryset = queryset.filter(status=status_param)
        # Filter by customer
        customer_param = self.request.query_params.get('customer')
        if customer_param:
            queryset = queryset.filter(customer_id=customer_param)
        # Filter by date range
        date_from = self.request.query_params.get('date_from')
        date_to = self.request.query_params.get('date_to')
        if date_from:
            queryset = queryset.filter(order_date__gte=date_from)
        if date_to:
            queryset = queryset.filter(order_date__lte=date_to)
        return queryset


class SalesOrderDetailView(PermissionRequiredMixin, generics.RetrieveAPIView):
    """GET: Detailed view of a single order with items."""

    permission_module = 'sales'
    permission_action = 'view'

    serializer_class = SalesOrderDetailSerializer

    def get_queryset(self):
        return SalesOrder.objects.select_related('customer', 'created_by').prefetch_related('items')


class SalesOrderCreateView(PermissionRequiredMixin, generics.CreateAPIView):
    """POST: Create a new sales order with items."""

    permission_module = 'sales'
    permission_action = 'create'

    serializer_class = CreateSalesOrderSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        order = serializer.save()
        return Response({
            'message': 'تم إنشاء أمر البيع بنجاح',
            'order': SalesOrderDetailSerializer(order).data,
        }, status=status.HTTP_201_CREATED)


class SalesOrderStatusView(PermissionRequiredMixin, views.APIView):
    """POST: Change order status (confirm/ship/deliver/cancel).

    Uses granular RBAC enforcement.
    """

    permission_module = 'sales'
    permission_action = 'edit'

    def post(self, request, pk):
        """Change the status of a sales order."""
        # Granular permission check (admin bypasses automatically)
        from users.permissions import user_has_module_permission
        if not user_has_module_permission(request.user, 'sales', 'edit'):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied(
                'ليس لديك صلاحية "تعديل" على وحدة "المبيعات". '
                'يرجى التواصل مع المسؤول لطلب الصلاحية اللازمة.'
            )

        try:
            order = SalesOrder.objects.select_related('customer', 'created_by').get(pk=pk)
        except SalesOrder.DoesNotExist:
            return Response(
                {'error': 'أمر البيع غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = ChangeOrderStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data['status']

        try:
            with transaction.atomic():
                order.change_status(new_status)
                if new_status == 'confirmed':
                    from accounting.views import create_sales_journal_entry
                    create_sales_journal_entry(order)
                elif new_status == 'cancelled':
                    from accounting.views import cancel_sales_journal_entry
                    cancel_sales_journal_entry(order)
        except ValueError as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({
            'message': f'تم تغيير حالة الأمر إلى "{order.get_status_display()}"',
            'order': SalesOrderDetailSerializer(order).data,
        })


class SalesOrderUpdateView(PermissionRequiredMixin, generics.UpdateAPIView):
    """PUT/PATCH: Update a draft sales order (replace items and recalculate total)."""

    permission_module = 'sales'
    permission_action = 'edit'

    serializer_class = CreateSalesOrderSerializer

    def get_queryset(self):
        return SalesOrder.objects.select_related('customer', 'created_by').prefetch_related('items')

    def update(self, request, *args, **kwargs):
        """Update a draft sales order by replacing all items."""
        partial = kwargs.pop('partial', False)
        instance = self.get_object()

        if instance.status != 'draft':
            return Response(
                {'error': 'يمكن تعديل الأوامر في حالة "مسودة" فقط'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            # Only replace items if items were explicitly provided
            if 'items' in serializer.validated_data:
                # Delete old items
                instance.items.all().delete()
                # Create new items from serializer
                items_data = serializer.validated_data['items']
            else:
                items_data = None

            if items_data is not None:
                for item_data in items_data:
                    SalesOrderItem.objects.create(
                        order=instance,
                        product_name=item_data['product_name'],
                        quantity=item_data['quantity'],
                        unit_price=item_data.get('unit_price', 0),
                    )
            # Update order fields
            instance.customer = serializer.validated_data.get('customer', instance.customer)
            instance.notes = serializer.validated_data.get('notes', instance.notes)
            instance.payment_terms = serializer.validated_data.get('payment_terms', instance.payment_terms)
            instance.due_date = serializer.validated_data.get('due_date', instance.due_date)
            instance.discount_percent = serializer.validated_data.get('discount_percent', instance.discount_percent)
            instance.vat_percent = serializer.validated_data.get('vat_percent', instance.vat_percent)
            instance.shipping_address = serializer.validated_data.get('shipping_address', instance.shipping_address)
            if items_data is not None:
                instance.calculate_totals()
            else:
                instance.save(update_fields=[
                    'customer', 'notes', 'payment_terms', 'due_date',
                    'discount_percent', 'vat_percent', 'shipping_address', 'updated_at',
                ])

        return Response({
            'message': 'تم تحديث أمر البيع بنجاح',
            'order': SalesOrderDetailSerializer(instance).data,
        })


class SalesOrderDeleteView(PermissionRequiredMixin, views.APIView):
    """DELETE: Delete a draft sales order (admin only, with granular check)."""

    permission_module = 'sales'
    permission_action = 'delete'

    def delete(self, request, pk):
        """Delete a sales order that is in draft status."""
        # Granular permission check (admin bypasses automatically)
        from users.permissions import user_has_module_permission
        if not user_has_module_permission(request.user, 'sales', 'delete'):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied(
                'ليس لديك صلاحية "حذف" على وحدة "المبيعات". '
                'يرجى التواصل مع المسؤول لطلب الصلاحية اللازمة.'
            )

        try:
            order = SalesOrder.objects.get(pk=pk)
        except SalesOrder.DoesNotExist:
            return Response(
                {'error': 'أمر البيع غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if order.status != 'draft':
            return Response(
                {'error': 'يمكن حذف الأوامر في حالة "مسودة" فقط'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        order.delete()
        return Response({'message': 'تم حذف أمر البيع بنجاح'})


# =============================================
# SalesReturn Views
# =============================================

class SalesReturnListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List sales returns. POST: Create a sales return (admin/sales)."""

    permission_module = 'sales'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['return_number', 'customer__name', 'sales_order__order_number']
    ordering_fields = ['return_number', 'return_date', 'status', 'total_amount', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return SalesReturnCreateSerializer
        return SalesReturnListSerializer

    def get_queryset(self):
        queryset = SalesReturn.objects.select_related('customer', 'sales_order')
        # Filter by status
        status_param = self.request.query_params.get('status')
        if status_param:
            queryset = queryset.filter(status=status_param)
        # Filter by customer
        customer_param = self.request.query_params.get('customer')
        if customer_param:
            queryset = queryset.filter(customer_id=customer_param)
        # Filter by sales order
        order_param = self.request.query_params.get('sales_order')
        if order_param:
            queryset = queryset.filter(sales_order_id=order_param)
        # Filter by date range
        date_from = self.request.query_params.get('date_from')
        date_to = self.request.query_params.get('date_to')
        if date_from:
            queryset = queryset.filter(return_date__gte=date_from)
        if date_to:
            queryset = queryset.filter(return_date__lte=date_to)
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        sales_return = serializer.save()
        return Response({
            'message': 'تم إنشاء طلب الإرجاع بنجاح',
            'return': SalesReturnDetailSerializer(sales_return).data,
        }, status=status.HTTP_201_CREATED)


class SalesReturnDetailView(PermissionRequiredMixin, generics.RetrieveAPIView):
    """GET: Detailed view of a single sales return."""

    permission_module = 'sales'
    permission_action = 'view'

    serializer_class = SalesReturnDetailSerializer

    def get_queryset(self):
        return SalesReturn.objects.select_related(
            'customer', 'sales_order', 'processed_by'
        )


class SalesReturnUpdateView(PermissionRequiredMixin, generics.UpdateAPIView):
    """PATCH: Update a sales return (admin/sales)."""

    permission_module = 'sales'
    permission_action = 'edit'

    serializer_class = SalesReturnDetailSerializer

    def get_queryset(self):
        return SalesReturn.objects.select_related(
            'customer', 'sales_order', 'processed_by'
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()

        if instance.status not in ('requested',):
            return Response(
                {'error': 'يمكن تعديل الإرجاعات في حالة "مطلوب" فقط'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)

        # Only allow updating certain fields
        updatable_fields = ['reason', 'refund_method', 'notes', 'items']
        for field in updatable_fields:
            if field in serializer.validated_data:
                if field == 'items':
                    for item in serializer.validated_data[field]:
                        if not isinstance(item.get('product_name'), str) or not item['product_name'].strip():
                            raise serializers.ValidationError(
                                {'items': 'كل بند يجب أن يحتوي على product_name صالح'}
                            )
                        if not isinstance(item.get('quantity'), (int, float)) or item['quantity'] < 1:
                            raise serializers.ValidationError(
                                {'items': 'الكمية يجب أن تكون رقماً أكبر من صفر'}
                            )
                setattr(instance, field, serializer.validated_data[field])

        instance.save()
        return Response({
            'message': 'تم تحديث طلب الإرجاع بنجاح',
            'return': SalesReturnDetailSerializer(instance).data,
        })


class SalesReturnProcessView(PermissionRequiredMixin, views.APIView):
    """POST: Process a sales return (approve/process/reject/cancel).

    Uses granular permission check for approve action.
    """

    permission_module = 'sales'
    permission_action = 'edit'

    def post(self, request, pk):
        """Process a sales return with the specified action."""
        # Granular permission check (admin bypasses automatically)
        from users.permissions import user_has_module_permission
        action_param = request.data.get('action', '') if hasattr(request, 'data') else ''

        # approve requires 'approve' permission, others require 'edit'
        required_action = 'approve' if action_param == 'approve' else 'edit'
        if not user_has_module_permission(request.user, 'sales', required_action):
            from rest_framework.exceptions import PermissionDenied
            action_label = 'اعتماد' if required_action == 'approve' else 'تعديل'
            raise PermissionDenied(
                f'ليس لديك صلاحية "{action_label}" على وحدة "المبيعات". '
                'يرجى التواصل مع المسؤول لطلب الصلاحية اللازمة.'
            )

        try:
            sales_return = SalesReturn.objects.select_related(
                'customer', 'sales_order', 'processed_by'
            ).get(pk=pk)
        except SalesReturn.DoesNotExist:
            return Response(
                {'error': 'طلب الإرجاع غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = SalesReturnProcessSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        action = serializer.validated_data['action']
        notes = serializer.validated_data.get('notes', '')

        try:
            if action == 'approve':
                sales_return.approve_return()
                message = 'تم اعتماد طلب الإرجاع بنجاح'
            elif action == 'process':
                sales_return.process_return(request.user)
                message = 'تمت معالجة طلب الإرجاع بنجاح'
            elif action == 'reject':
                sales_return.reject_return()
                message = 'تم رفض طلب الإرجاع'
            elif action == 'cancel':
                sales_return.cancel_return()
                message = 'تم إلغاء طلب الإرجاع'
            else:
                return Response(
                    {'error': 'إجراء غير صالح'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Update notes if provided
            if notes:
                sales_return.notes = notes
                sales_return.save(update_fields=['notes', 'updated_at'])

        except ValueError as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({
            'message': message,
            'return': SalesReturnDetailSerializer(sales_return).data,
        })


# =============================================
# DeliveryOrder Views
# =============================================

class DeliveryOrderListView(PermissionRequiredMixin, generics.ListCreateAPIView):
    """GET: List delivery orders. POST: Create a delivery order (admin/sales)."""

    permission_module = 'sales'
    permission_action = {'get': 'view', 'post': 'create'}

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['delivery_number', 'customer__name', 'sales_order__order_number', 'tracking_number']
    ordering_fields = ['delivery_number', 'status', 'shipping_date', 'created_at']
    ordering = ['-created_at']

    def get_serializer_class(self):
        if self.request.method == 'POST':
            return DeliveryOrderCreateSerializer
        return DeliveryOrderListSerializer

    def get_queryset(self):
        queryset = DeliveryOrder.objects.select_related('customer', 'sales_order', 'created_by')
        # Filter by status
        status_param = self.request.query_params.get('status')
        if status_param:
            queryset = queryset.filter(status=status_param)
        # Filter by customer
        customer_param = self.request.query_params.get('customer')
        if customer_param:
            queryset = queryset.filter(customer_id=customer_param)
        # Filter by sales order
        order_param = self.request.query_params.get('sales_order')
        if order_param:
            queryset = queryset.filter(sales_order_id=order_param)
        return queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        delivery = serializer.save()
        return Response({
            'message': 'تم إنشاء أمر التسليم بنجاح',
            'delivery': DeliveryOrderDetailSerializer(delivery).data,
        }, status=status.HTTP_201_CREATED)


class DeliveryOrderDetailView(PermissionRequiredMixin, generics.RetrieveAPIView):
    """GET: Detailed view of a single delivery order."""

    permission_module = 'sales'
    permission_action = 'view'

    serializer_class = DeliveryOrderDetailSerializer

    def get_queryset(self):
        return DeliveryOrder.objects.select_related(
            'customer', 'sales_order', 'created_by'
        )


class DeliveryOrderUpdateView(PermissionRequiredMixin, generics.UpdateAPIView):
    """PATCH: Update a delivery order (admin/sales)."""

    permission_module = 'sales'
    permission_action = 'edit'

    serializer_class = DeliveryOrderDetailSerializer

    def get_queryset(self):
        return DeliveryOrder.objects.select_related(
            'customer', 'sales_order', 'created_by'
        )

    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()

        if instance.status not in ('pending', 'preparing'):
            return Response(
                {'error': 'يمكن تعديل أوامر التسليم في حالة "قيد الانتظار" أو "قيد التجهيز" فقط'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)

        # Only allow updating certain fields
        updatable_fields = [
            'shipping_address', 'city', 'country',
            'carrier_name', 'tracking_number', 'notes',
        ]
        for field in updatable_fields:
            if field in serializer.validated_data:
                setattr(instance, field, serializer.validated_data[field])

        instance.save()
        return Response({
            'message': 'تم تحديث أمر التسليم بنجاح',
            'delivery': DeliveryOrderDetailSerializer(instance).data,
        })


class DeliveryOrderStatusView(PermissionRequiredMixin, views.APIView):
    """POST: Change delivery order status.

    Uses granular permission check for status changes.
    """

    permission_module = 'sales'
    permission_action = 'edit'

    def post(self, request, pk):
        """Change the status of a delivery order."""
        # Granular permission check (admin bypasses automatically)
        from users.permissions import user_has_module_permission
        if not user_has_module_permission(request.user, 'sales', 'edit'):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied(
                'ليس لديك صلاحية "تعديل" على وحدة "المبيعات". '
                'يرجى التواصل مع المسؤول لطلب الصلاحية اللازمة.'
            )

        try:
            delivery = DeliveryOrder.objects.select_related(
                'customer', 'sales_order', 'created_by'
            ).get(pk=pk)
        except DeliveryOrder.DoesNotExist:
            return Response(
                {'error': 'أمر التسليم غير موجود'},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = DeliveryOrderStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_status = serializer.validated_data['status']

        try:
            delivery.change_status(new_status)
        except ValueError as e:
            return Response(
                {'error': str(e)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Auto-update sales order status when delivery is delivered
        if new_status == 'delivered':
            try:
                order = delivery.sales_order
                if order.status == 'shipped':
                    order.change_status('delivered')
                elif order.status == 'partially_shipped':
                    # Check if all deliveries for this order are delivered
                    all_delivered = order.deliveries.filter(
                        status='delivered'
                    ).count() == order.deliveries.count()
                    if all_delivered:
                        order.change_status('delivered')
            except Exception as e:
                logger.error('Linked sales order status update failed after delivery: %s', e, exc_info=True)

        return Response({
            'message': f'تم تغيير حالة التسليم إلى "{delivery.get_status_display()}"',
            'delivery': DeliveryOrderDetailSerializer(delivery).data,
        })


# =============================================
# Export Views
# =============================================

class CustomerExportView(PermissionRequiredMixin, views.APIView):
    """GET: Export customers to Excel."""

    permission_module = 'sales'
    permission_action = 'export'

    def get(self, request):
        from core.utils import export_to_excel
        queryset = Customer.objects.filter(is_active=True)
        columns = [
            ('name', 'اسم العميل', 30),
            ('email', 'البريد الإلكتروني', 30),
            ('phone', 'الهاتف', 15),
            ('address', 'العنوان', 35),
            ('is_active', 'نشط', 10),
            ('created_at', 'تاريخ الإنشاء', 20),
        ]
        data = []
        for c in queryset:
            data.append({
                'name': c.name,
                'email': c.email or '',
                'phone': c.phone or '',
                'address': c.address or '',
                'is_active': c.is_active,
                'created_at': str(c.created_at.strftime('%Y-%m-%d %H:%M')) if c.created_at else '',
            })
        return export_to_excel(data, columns, 'العملاء', 'customers.xlsx')


class SalesOrderExportView(PermissionRequiredMixin, views.APIView):
    """GET: Export sales orders to Excel."""

    permission_module = 'sales'
    permission_action = 'export'

    def get(self, request):
        from core.utils import export_to_excel
        queryset = SalesOrder.objects.select_related('customer', 'created_by')
        columns = [
            ('order_number', 'رقم الأمر', 20),
            ('customer', 'العميل', 25),
            ('status', 'الحالة', 15),
            ('order_date', 'تاريخ الأمر', 15),
            ('total_amount', 'الإجمالي', 15),
            ('notes', 'ملاحظات', 30),
            ('created_at', 'تاريخ الإنشاء', 20),
        ]
        data = []
        for o in queryset:
            data.append({
                'order_number': o.order_number,
                'customer': o.customer.name if o.customer else '',
                'status': o.get_status_display(),
                'order_date': str(o.order_date) if o.order_date else '',
                'total_amount': str(o.total_amount),
                'notes': o.notes or '',
                'created_at': str(o.created_at.strftime('%Y-%m-%d %H:%M')) if o.created_at else '',
            })
        return export_to_excel(data, columns, 'أوامر البيع', 'sales_orders.xlsx')


# =============================================
# Stats View
# =============================================

class SalesStatsView(PermissionRequiredMixin, generics.GenericAPIView):
    """GET: Sales statistics for dashboard."""

    permission_module = 'sales'
    permission_action = 'view'
    serializer_class = SalesStatsSerializer

    def get(self, request):
        today = timezone.now().date()
        this_month = today.replace(day=1)

        qs = SalesOrder.objects.filter(status__in=('draft', 'confirmed', 'shipped', 'delivered'))
        stats = qs.aggregate(
            total_orders=Count('id'),
            pending_orders=Count('id', filter=Q(status='draft')),
            confirmed_orders=Count('id', filter=Q(status__in=('confirmed', 'shipped', 'delivered'))),
            total_sales=Coalesce(
                Sum('total_amount', filter=Q(status__in=('confirmed', 'shipped', 'delivered'))),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            ),
            today_sales=Coalesce(
                Sum('total_amount', filter=Q(status__in=('confirmed', 'shipped', 'delivered'), order_date=today)),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            ),
            this_month_sales=Coalesce(
                Sum('total_amount', filter=Q(status__in=('confirmed', 'shipped', 'delivered'), order_date__gte=this_month)),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            ),
        )
        total_customers = Customer.objects.filter(is_active=True).count()

        serializer = self.get_serializer(stats)
        return Response(serializer.data)
