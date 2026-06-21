"""
Admin configuration for Sales models.
"""

from django.contrib import admin
from .models import Product, Customer, SalesOrder, SalesOrderItem, SalesReturn, DeliveryOrder


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = (
        'name', 'sku', 'category', 'unit_price',
        'unit', 'is_active', 'created_at',
    )
    list_filter = ('category', 'is_active', 'created_at')
    search_fields = ('name', 'sku', 'description')
    ordering = ('-created_at',)


class SalesOrderItemInline(admin.TabularInline):
    """Inline editor for order items."""
    model = SalesOrderItem
    extra = 0
    readonly_fields = ('subtotal',)
    fields = ('product_name', 'quantity', 'unit_price', 'subtotal')


@admin.register(Customer)
class CustomerAdmin(admin.ModelAdmin):
    list_display = (
        'name', 'email', 'phone', 'customer_type',
        'credit_limit', 'payment_terms', 'is_active', 'created_at',
    )
    list_filter = ('is_active', 'customer_type', 'payment_terms', 'created_at')
    search_fields = ('name', 'email', 'phone', 'tax_number')
    ordering = ('-created_at',)

    fieldsets = (
        ('معلومات العميل', {
            'fields': ('name', 'email', 'phone', 'address', 'city', 'country')
        }),
        ('المعلومات المالية', {
            'fields': ('credit_limit', 'payment_terms', 'tax_number')
        }),
        ('معلومات إضافية', {
            'fields': ('customer_type', 'notes', 'is_active')
        }),
    )


@admin.register(SalesOrder)
class SalesOrderAdmin(admin.ModelAdmin):
    list_display = (
        'order_number', 'customer', 'status', 'order_date',
        'total_amount', 'payment_terms', 'created_by', 'created_at',
    )
    list_filter = ('status', 'payment_terms', 'order_date', 'created_at')
    search_fields = ('order_number', 'customer__name', 'notes')
    ordering = ('-created_at',)
    readonly_fields = ('order_number', 'total_amount', 'vat_amount', 'created_at', 'updated_at')
    inlines = [SalesOrderItemInline]

    fieldsets = (
        ('معلومات الأمر', {
            'fields': ('order_number', 'customer', 'status', 'order_date', 'payment_terms', 'due_date')
        }),
        ('التفاصيل المالية', {
            'fields': ('discount_percent', 'discount_amount', 'vat_percent', 'vat_amount', 'total_amount')
        }),
        ('الشحن والملاحظات', {
            'fields': ('shipping_address', 'notes', 'created_by')
        }),
    )


@admin.register(SalesOrderItem)
class SalesOrderItemAdmin(admin.ModelAdmin):
    list_display = ('order', 'product_name', 'quantity', 'unit_price', 'subtotal')
    list_filter = ('order__status',)
    search_fields = ('order__order_number', 'product_name')
    ordering = ('-order__created_at',)


@admin.register(SalesReturn)
class SalesReturnAdmin(admin.ModelAdmin):
    list_display = (
        'return_number', 'sales_order', 'customer', 'status',
        'reason', 'total_amount', 'refund_method', 'return_date',
    )
    list_filter = ('status', 'reason', 'refund_method', 'return_date')
    search_fields = ('return_number', 'sales_order__order_number', 'customer__name')
    ordering = ('-created_at',)
    readonly_fields = ('return_number', 'total_amount', 'created_at', 'updated_at')

    fieldsets = (
        ('معلومات الإرجاع', {
            'fields': ('return_number', 'sales_order', 'customer', 'return_date', 'reason', 'status')
        }),
        ('المنتجات المرتجعة', {
            'fields': ('items', 'total_amount')
        }),
        ('الاسترداد', {
            'fields': ('refund_method', 'processed_by')
        }),
        ('ملاحظات', {
            'fields': ('notes',)
        }),
    )


@admin.register(DeliveryOrder)
class DeliveryOrderAdmin(admin.ModelAdmin):
    list_display = (
        'delivery_number', 'sales_order', 'customer', 'status',
        'carrier_name', 'tracking_number', 'shipping_date', 'created_at',
    )
    list_filter = ('status', 'shipping_date', 'created_at')
    search_fields = ('delivery_number', 'sales_order__order_number', 'customer__name', 'tracking_number')
    ordering = ('-created_at',)
    readonly_fields = ('delivery_number', 'created_at', 'updated_at')

    fieldsets = (
        ('معلومات التسليم', {
            'fields': ('delivery_number', 'sales_order', 'customer', 'status')
        }),
        ('عنوان الشحن', {
            'fields': ('shipping_address', 'city', 'country')
        }),
        ('معلومات الشحن', {
            'fields': ('carrier_name', 'tracking_number', 'shipping_date', 'delivered_at')
        }),
        ('ملاحظات', {
            'fields': ('notes', 'created_by')
        }),
    )
