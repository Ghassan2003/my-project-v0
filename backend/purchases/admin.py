"""
Admin configuration for Purchases models.
"""

from django.contrib import admin
from .models import Supplier, PurchaseOrder, PurchaseOrderItem, PurchaseRequisition, PurchaseRequisitionItem


class PurchaseOrderItemInline(admin.TabularInline):
    """Inline editor for purchase order items."""
    model = PurchaseOrderItem
    extra = 0
    readonly_fields = ('subtotal',)
    fields = ('product_name', 'quantity', 'unit_price', 'subtotal', 'received_quantity')


@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display = ('name', 'name_en', 'email', 'phone', 'is_active', 'balance', 'created_at')
    list_filter = ('is_active', 'created_at')
    search_fields = ('name', 'name_en', 'email', 'phone')
    ordering = ('-created_at',)


@admin.register(PurchaseOrder)
class PurchaseOrderAdmin(admin.ModelAdmin):
    list_display = (
        'order_number', 'supplier', 'status', 'order_date', 'expected_date',
        'total_amount', 'created_by', 'created_at',
    )
    list_filter = ('status', 'order_date', 'created_at')
    search_fields = ('order_number', 'supplier__name', 'notes')
    ordering = ('-created_at',)
    readonly_fields = ('order_number', 'total_amount', 'created_at', 'updated_at')
    inlines = [PurchaseOrderItemInline]

    fieldsets = (
        ('معلومات الأمر', {
            'fields': ('order_number', 'supplier', 'status', 'order_date', 'expected_date')
        }),
        ('التفاصيل', {
            'fields': ('total_amount', 'notes', 'created_by')
        }),
    )


@admin.register(PurchaseOrderItem)
class PurchaseOrderItemAdmin(admin.ModelAdmin):
    list_display = ('order', 'product_name', 'quantity', 'unit_price', 'subtotal', 'received_quantity')
    list_filter = ('order__status',)
    search_fields = ('order__order_number', 'product_name')
    ordering = ('-order__created_at',)


class PurchaseRequisitionItemInline(admin.TabularInline):
    """Inline editor for purchase requisition items."""
    model = PurchaseRequisitionItem
    extra = 0
    readonly_fields = ('subtotal',)
    fields = ('product_name', 'quantity', 'unit_price', 'subtotal', 'notes')


@admin.register(PurchaseRequisition)
class PurchaseRequisitionAdmin(admin.ModelAdmin):
    list_display = (
        'requisition_number', 'title', 'priority', 'status',
        'requested_by', 'approved_by', 'department', 'required_date',
        'estimated_budget', 'created_at',
    )
    list_filter = ('status', 'priority', 'department')
    search_fields = ('requisition_number', 'title', 'notes')
    ordering = ('-created_at',)
    readonly_fields = ('requisition_number', 'created_at', 'updated_at')
    inlines = [PurchaseRequisitionItemInline]


@admin.register(PurchaseRequisitionItem)
class PurchaseRequisitionItemAdmin(admin.ModelAdmin):
    list_display = ('requisition', 'product_name', 'quantity', 'unit_price', 'subtotal')
    search_fields = ('requisition__requisition_number', 'product_name')
    ordering = ('-requisition__created_at',)
