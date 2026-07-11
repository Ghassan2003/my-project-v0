"""
Serializers for the Sales module.
Handles Product, Customer, SalesOrder, SalesOrderItem, SalesReturn, and DeliveryOrder data transformation.
"""

from rest_framework import serializers
from django.db import transaction
from .models import (
    Product, Customer, SalesOrder, SalesOrderItem,
    SalesReturn, DeliveryOrder,
    PAYMENT_TERMS_CHOICES,
)


# =============================================
# Product Serializers
# =============================================

class ProductListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing products."""

    class Meta:
        model = Product
        fields = ('id', 'name', 'sku', 'category', 'unit_price', 'unit', 'is_active', 'created_at')
        read_only_fields = ('id', 'created_at')


class ProductCreateUpdateSerializer(serializers.ModelSerializer):
    """Serializer for creating/updating products."""

    class Meta:
        model = Product
        fields = ('id', 'name', 'sku', 'description', 'category', 'unit_price', 'unit', 'is_active')
        read_only_fields = ('id',)


class ProductDetailSerializer(serializers.ModelSerializer):
    """Detailed product serializer."""

    class Meta:
        model = Product
        fields = ('id', 'name', 'sku', 'description', 'category', 'unit_price', 'unit', 'is_active', 'created_at', 'updated_at')
        read_only_fields = ('id', 'created_at', 'updated_at')


# =============================================
# Customer Serializers
# =============================================

class CustomerListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing customers."""

    orders_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Customer
        fields = (
            'id', 'name', 'email', 'phone', 'is_active',
            'orders_count', 'created_at',
        )
        read_only_fields = ('id', 'orders_count', 'created_at')


class CustomerCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating a new customer."""

    class Meta:
        model = Customer
        fields = ('name', 'email', 'phone', 'address')


class CustomerUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating customer info with all new fields."""

    class Meta:
        model = Customer
        fields = (
            'name', 'email', 'phone', 'address', 'city', 'country',
            'credit_limit', 'payment_terms', 'tax_number',
            'customer_type', 'notes',
        )


class CustomerDetailSerializer(serializers.ModelSerializer):
    """Detailed customer serializer with stats."""

    orders_count = serializers.IntegerField(read_only=True, default=0)
    total_spent = serializers.DecimalField(max_digits=14, decimal_places=2, read_only=True)
    outstanding_balance = serializers.DecimalField(
        max_digits=14, decimal_places=2, read_only=True
    )
    credit_utilization_percent = serializers.DecimalField(
        max_digits=14, decimal_places=2, read_only=True
    )

    class Meta:
        model = Customer
        fields = (
            'id', 'name', 'email', 'phone', 'address', 'city', 'country',
            'credit_limit', 'payment_terms', 'tax_number', 'customer_type',
            'notes', 'is_active', 'orders_count', 'total_spent',
            'outstanding_balance', 'credit_utilization_percent',
            'created_at', 'updated_at',
        )
        read_only_fields = (
            'id', 'created_at', 'updated_at',
            'outstanding_balance', 'credit_utilization_percent',
        )


# =============================================
# SalesOrderItem Serializers
# =============================================

class SalesOrderItemSerializer(serializers.ModelSerializer):
    """Serializer for order line items."""

    product_name = serializers.CharField(read_only=True)

    class Meta:
        model = SalesOrderItem
        fields = (
            'id', 'product_name',
            'quantity', 'unit_price', 'subtotal',
        )
        read_only_fields = ('id', 'subtotal')


class SalesOrderItemCreateSerializer(serializers.ModelSerializer):
    """Serializer for adding items to an order."""

    class Meta:
        model = SalesOrderItem
        fields = ('product_name', 'quantity', 'unit_price')

    def validate_product_name(self, value):
        """Validate that product_name corresponds to an actual Product."""
        if not Product.objects.filter(name=value).exists():
            raise serializers.ValidationError(f'المنتج "{value}" غير موجود في السجلات')
        return value

    def validate_quantity(self, value):
        if value <= 0:
            raise serializers.ValidationError('الكمية يجب أن تكون أكبر من صفر')
        return value

    def validate_unit_price(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError('السعر يجب أن يكون أكبر من صفر')
        return value


# =============================================
# SalesOrder Serializers
# =============================================

class SalesOrderListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing orders."""

    customer_name = serializers.CharField(source='customer.name', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    items_count = serializers.IntegerField(read_only=True, default=0)
    created_by_name = serializers.CharField(source='created_by.username', read_only=True, default='')

    class Meta:
        model = SalesOrder
        fields = (
            'id', 'order_number', 'customer', 'customer_name',
            'status', 'status_display', 'order_date', 'total_amount',
            'items_count', 'created_by_name', 'created_at',
        )
        read_only_fields = ('id', 'order_number', 'total_amount', 'created_at')


class SalesOrderDetailSerializer(serializers.ModelSerializer):
    """Detailed serializer with items."""

    customer_name = serializers.CharField(source='customer.name', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    items = SalesOrderItemSerializer(many=True, read_only=True)
    created_by_name = serializers.CharField(source='created_by.username', read_only=True, default='')

    class Meta:
        model = SalesOrder
        fields = (
            'id', 'order_number', 'customer', 'customer_name',
            'status', 'status_display', 'order_date', 'total_amount',
            'payment_terms', 'due_date', 'discount_percent', 'discount_amount',
            'vat_percent', 'vat_amount', 'shipping_address',
            'notes', 'items', 'created_by', 'created_by_name',
            'created_at', 'updated_at',
        )
        read_only_fields = (
            'id', 'order_number', 'total_amount', 'created_by',
            'created_at', 'updated_at',
        )


class CreateSalesOrderSerializer(serializers.ModelSerializer):
    """
    Serializer for creating a new sales order with items.
    Captures product prices at order time.
    """

    items = SalesOrderItemCreateSerializer(many=True)

    class Meta:
        model = SalesOrder
        fields = (
            'customer', 'notes', 'items',
            'payment_terms', 'due_date', 'discount_percent',
            'vat_percent', 'shipping_address',
        )

    def validate_items(self, value):
        """Validate order items: at least one item, each with a product name."""
        if not value:
            raise serializers.ValidationError('يجب إضافة منتج واحد على الأقل للأمر')
        for item_data in value:
            if not item_data.get('product_name'):
                raise serializers.ValidationError('يجب تحديد اسم المنتج لكل بند')
        return value

    @transaction.atomic
    def create(self, validated_data):
        items_data = validated_data.pop('items', [])
        order = SalesOrder.objects.create(
            **validated_data,
            created_by=self.context['request'].user,
        )

        for item_data in items_data:
            SalesOrderItem.objects.create(
                order=order,
                product_name=item_data['product_name'],
                quantity=item_data['quantity'],
                unit_price=item_data.get('unit_price', 0),
            )

        order.calculate_totals()
        return order


class ChangeOrderStatusSerializer(serializers.Serializer):
    """Serializer for changing order status."""

    status = serializers.ChoiceField(
        choices=SalesOrder.STATUS_CHOICES,
        error_messages={'invalid_choice': 'حالة غير صالحة'},
    )


# =============================================
# SalesReturn Serializers
# =============================================

class SalesReturnListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing sales returns."""

    customer_name = serializers.CharField(source='customer.name', read_only=True)
    order_number = serializers.CharField(source='sales_order.order_number', read_only=True)
    reason_display = serializers.CharField(source='get_reason_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    refund_method_display = serializers.CharField(source='get_refund_method_display', read_only=True)

    class Meta:
        model = SalesReturn
        fields = (
            'id', 'return_number', 'order_number', 'customer', 'customer_name',
            'return_date', 'reason', 'reason_display', 'status', 'status_display',
            'total_amount', 'refund_method', 'refund_method_display',
            'created_at',
        )
        read_only_fields = ('id', 'return_number', 'total_amount', 'created_at')


class SalesReturnItemSerializer(serializers.Serializer):
    """Serializer for items within a sales return."""

    product_name = serializers.CharField()
    quantity = serializers.IntegerField(min_value=1)
    unit_price = serializers.DecimalField(max_digits=12, decimal_places=2)


class SalesReturnCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating a new sales return."""

    items = SalesReturnItemSerializer(many=True)

    class Meta:
        model = SalesReturn
        fields = (
            'sales_order', 'customer', 'return_date', 'reason',
            'refund_method', 'items', 'notes',
        )

    def validate(self, attrs):
        sales_order = attrs.get('sales_order')
        if sales_order and sales_order.status not in ('confirmed', 'shipped', 'delivered', 'partially_shipped'):
            raise serializers.ValidationError(
                {'sales_order': 'لا يمكن إنشاء إرجاع لأمر بيع في حالة "%s"' % sales_order.get_status_display()}
            )
        return attrs

    def validate_items(self, value):
        """Validate return items: at least one item, each with required fields."""
        if not value:
            raise serializers.ValidationError('يجب إضافة منتج واحد على الأقل للإرجاع')
        for item_data in value:
            if not item_data.get('product_name'):
                raise serializers.ValidationError('يجب تحديد اسم المنتج لكل بند')
            if item_data.get('quantity', 0) <= 0:
                raise serializers.ValidationError('الكمية يجب أن تكون أكبر من صفر')
        return value

    @transaction.atomic
    def create(self, validated_data):
        items_data = validated_data.pop('items', [])
        return_obj = SalesReturn(**validated_data)
        return_obj.items = items_data
        return_obj.save()
        return return_obj


class SalesReturnDetailSerializer(serializers.ModelSerializer):
    """Detailed serializer for sales returns."""

    customer_name = serializers.CharField(source='customer.name', read_only=True)
    order_number = serializers.CharField(source='sales_order.order_number', read_only=True)
    reason_display = serializers.CharField(source='get_reason_display', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    refund_method_display = serializers.CharField(source='get_refund_method_display', read_only=True)
    processed_by_name = serializers.CharField(
        source='processed_by.username', read_only=True, default=''
    )

    class Meta:
        model = SalesReturn
        fields = (
            'id', 'return_number', 'sales_order', 'order_number',
            'customer', 'customer_name', 'return_date',
            'reason', 'reason_display', 'status', 'status_display',
            'items', 'total_amount', 'refund_method', 'refund_method_display',
            'processed_by', 'processed_by_name', 'notes',
            'created_at', 'updated_at',
        )
        read_only_fields = (
            'id', 'return_number', 'total_amount',
            'created_at', 'updated_at',
        )


class SalesReturnProcessSerializer(serializers.Serializer):
    """Serializer for processing a sales return (approve/process/reject)."""

    action = serializers.ChoiceField(
        choices=['approve', 'process', 'reject', 'cancel'],
        error_messages={'invalid_choice': 'إجراء غير صالح'},
    )
    notes = serializers.CharField(required=False, allow_blank=True, default='')


# =============================================
# DeliveryOrder Serializers
# =============================================

class DeliveryOrderListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing delivery orders."""

    customer_name = serializers.CharField(source='customer.name', read_only=True)
    order_number = serializers.CharField(source='sales_order.order_number', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    created_by_name = serializers.CharField(source='created_by.username', read_only=True, default='')

    class Meta:
        model = DeliveryOrder
        fields = (
            'id', 'delivery_number', 'order_number', 'customer', 'customer_name',
            'status', 'status_display', 'city', 'country',
            'carrier_name', 'tracking_number', 'shipping_date',
            'created_by_name', 'created_at',
        )
        read_only_fields = ('id', 'delivery_number', 'created_at')


class DeliveryOrderCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating a new delivery order."""

    class Meta:
        model = DeliveryOrder
        fields = (
            'sales_order', 'customer', 'shipping_address',
            'city', 'country', 'carrier_name', 'tracking_number',
            'notes',
        )

    def validate_shipping_address(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError('يجب تحديد عنوان الشحن')
        return value

    def validate_city(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError('يجب تحديد المدينة')
        return value

    def validate_country(self, value):
        if not value or not value.strip():
            raise serializers.ValidationError('يجب تحديد البلد')
        return value

    def validate(self, attrs):
        sales_order = attrs.get('sales_order')
        customer = attrs.get('customer')
        if sales_order:
            if sales_order.status not in ('confirmed', 'shipped', 'partially_shipped'):
                raise serializers.ValidationError(
                    {'sales_order': 'لا يمكن إنشاء أمر تسليم لأمر بيع في حالة "%s"' % sales_order.get_status_display()}
                )
        if sales_order and customer and sales_order.customer_id != customer.id:
            raise serializers.ValidationError(
                {'customer': 'العميل يجب أن يطابق عميل أمر البيع'}
            )
        return attrs

    def create(self, validated_data):
        delivery = DeliveryOrder.objects.create(
            **validated_data,
            created_by=self.context['request'].user,
        )
        return delivery


class DeliveryOrderDetailSerializer(serializers.ModelSerializer):
    """Detailed serializer for delivery orders."""

    customer_name = serializers.CharField(source='customer.name', read_only=True)
    order_number = serializers.CharField(source='sales_order.order_number', read_only=True)
    status_display = serializers.CharField(source='get_status_display', read_only=True)
    created_by_name = serializers.CharField(source='created_by.username', read_only=True, default='')

    class Meta:
        model = DeliveryOrder
        fields = (
            'id', 'delivery_number', 'sales_order', 'order_number',
            'customer', 'customer_name', 'status', 'status_display',
            'shipping_address', 'city', 'country',
            'carrier_name', 'tracking_number', 'shipping_date', 'delivered_at',
            'notes', 'created_by', 'created_by_name',
            'created_at', 'updated_at',
        )
        read_only_fields = (
            'id', 'delivery_number', 'created_by',
            'created_at', 'updated_at',
        )


class DeliveryOrderStatusSerializer(serializers.Serializer):
    """Serializer for changing delivery order status."""

    status = serializers.ChoiceField(
        choices=DeliveryOrder.DELIVERY_STATUS_CHOICES,
        error_messages={'invalid_choice': 'حالة غير صالحة'},
    )


# =============================================
# Sales Stats Serializer
# =============================================

class SalesStatsSerializer(serializers.Serializer):
    """Serializer for sales dashboard statistics."""

    total_orders = serializers.IntegerField()
    pending_orders = serializers.IntegerField()
    confirmed_orders = serializers.IntegerField()
    total_sales = serializers.DecimalField(max_digits=14, decimal_places=2)
    today_sales = serializers.DecimalField(max_digits=14, decimal_places=2)
    this_month_sales = serializers.DecimalField(max_digits=14, decimal_places=2)
