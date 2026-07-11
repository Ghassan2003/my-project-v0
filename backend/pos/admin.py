from django.contrib import admin
from .models import (
    POSShift,
    POSSale,
    POSRefund,
    POSHoldOrder,
    CashDrawerTransaction,
    PriceList,
    DiscountRule,
    PromoCode,
    LoyaltyProgram,
    LoyaltyTransaction,
    RestaurantTable,
    InstallmentPlan,
    InstallmentPayment,
)


@admin.register(POSShift)
class POSShiftAdmin(admin.ModelAdmin):
    list_display = [
        'shift_number', 'cashier', 'start_time', 'end_time',
        'status', 'opening_cash', 'closing_cash', 'expected_cash',
        'difference', 'total_sales', 'total_transactions',
    ]
    list_filter = ['status', 'created_at']
    search_fields = ['shift_number', 'cashier__username', 'cashier__first_name']
    readonly_fields = [
        'shift_number', 'expected_cash', 'difference',
        'total_sales', 'total_transactions', 'total_refunds',
    ]
    date_hierarchy = 'created_at'


@admin.register(POSSale)
class POSSaleAdmin(admin.ModelAdmin):
    list_display = [
        'receipt_number', 'shift', 'customer', 'total_amount',
        'payment_method', 'status', 'created_at',
    ]
    list_filter = ['status', 'payment_method', 'created_at']
    search_fields = ['receipt_number', 'notes']
    readonly_fields = ['receipt_number', 'vat_amount']
    date_hierarchy = 'created_at'


@admin.register(POSRefund)
class POSRefundAdmin(admin.ModelAdmin):
    list_display = [
        'refund_number', 'sale', 'shift', 'refund_amount',
        'refund_method', 'processed_by', 'created_at',
    ]
    list_filter = ['refund_method', 'created_at']
    search_fields = ['refund_number', 'reason', 'sale__receipt_number']
    readonly_fields = ['refund_number']
    date_hierarchy = 'created_at'


@admin.register(POSHoldOrder)
class POSHoldOrderAdmin(admin.ModelAdmin):
    list_display = [
        'hold_number', 'shift', 'customer_name', 'total_amount',
        'is_recovered', 'created_at',
    ]
    list_filter = ['is_recovered', 'created_at']
    search_fields = ['hold_number', 'customer_name']
    readonly_fields = ['hold_number']


@admin.register(CashDrawerTransaction)
class CashDrawerTransactionAdmin(admin.ModelAdmin):
    list_display = [
        'shift', 'transaction_type', 'amount', 'description',
        'created_by', 'created_at',
    ]
    list_filter = ['transaction_type', 'created_at']
    search_fields = ['description', 'shift__shift_number']
    date_hierarchy = 'created_at'


@admin.register(PriceList)
class PriceListAdmin(admin.ModelAdmin):
    list_display = [
        'name', 'is_default', 'is_active',
        'valid_from', 'valid_until', 'created_at',
    ]
    list_filter = ['is_default', 'is_active']
    search_fields = ['name', 'description']


@admin.register(DiscountRule)
class DiscountRuleAdmin(admin.ModelAdmin):
    list_display = [
        'name', 'discount_type', 'discount_value', 'applies_to',
        'min_quantity', 'is_active', 'priority',
        'valid_from', 'valid_until',
    ]
    list_filter = ['discount_type', 'applies_to', 'is_active']
    search_fields = ['name', 'product_category']


@admin.register(PromoCode)
class PromoCodeAdmin(admin.ModelAdmin):
    list_display = [
        'code', 'discount_type', 'discount_value',
        'min_order_amount', 'max_uses', 'used_count',
        'is_active', 'valid_from', 'valid_until',
    ]
    list_filter = ['discount_type', 'is_active']
    search_fields = ['code', 'description']
    readonly_fields = ['used_count']


@admin.register(LoyaltyProgram)
class LoyaltyProgramAdmin(admin.ModelAdmin):
    list_display = [
        'name', 'points_per_currency', 'min_redemption_points',
        'points_value', 'is_active', 'created_at',
    ]
    list_filter = ['is_active']
    search_fields = ['name', 'description']


@admin.register(LoyaltyTransaction)
class LoyaltyTransactionAdmin(admin.ModelAdmin):
    list_display = [
        'loyalty_program', 'customer', 'pos_sale',
        'transaction_type', 'points', 'balance_after',
        'created_at',
    ]
    list_filter = ['transaction_type', 'created_at']
    search_fields = [
        'customer__name', 'loyalty_program__name', 'description',
    ]
    date_hierarchy = 'created_at'


@admin.register(RestaurantTable)
class RestaurantTableAdmin(admin.ModelAdmin):
    list_display = [
        'table_number', 'capacity', 'area',
        'status', 'current_shift', 'updated_at',
    ]
    list_filter = ['status', 'area']
    search_fields = ['table_number', 'area']


@admin.register(InstallmentPlan)
class InstallmentPlanAdmin(admin.ModelAdmin):
    list_display = [
        'pos_sale', 'customer', 'total_amount', 'paid_amount',
        'remaining_amount', 'number_of_installments', 'paid_installments',
        'next_due_date', 'status',
    ]
    list_filter = ['status']
    search_fields = [
        'pos_sale__receipt_number', 'customer__name', 'notes',
    ]
    readonly_fields = ['remaining_amount']
    date_hierarchy = 'created_at'


@admin.register(InstallmentPayment)
class InstallmentPaymentAdmin(admin.ModelAdmin):
    list_display = [
        'installment_plan', 'installment_number', 'amount',
        'due_date', 'paid_date', 'payment_method',
        'status', 'paid_amount',
    ]
    list_filter = ['status', 'payment_method']
    search_fields = [
        'installment_plan__pos_sale__receipt_number',
        'installment_plan__customer__name',
    ]
    readonly_fields = ['installment_number']
