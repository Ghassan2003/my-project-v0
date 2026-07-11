"""
تكوين لوحة الإدارة لوحدة إدارة علاقات العملاء (CRM).
"""

from django.contrib import admin
from .models import (
    Company,
    Contact,
    Lead,
    LeadActivity,
    CustomerSegment,
    Campaign,
    CampaignActivity,
    SLAPolicy,
    Ticket,
    TicketComment,
    Quotation,
    QuotationItem,
    Commission,
)


@admin.register(Company)
class CompanyAdmin(admin.ModelAdmin):
    list_display = (
        'name', 'name_en', 'industry', 'city', 'country',
        'company_type', 'annual_revenue', 'employee_count',
        'is_active', 'assigned_to',
    )
    list_filter = ('company_type', 'is_active', 'country', 'city')
    search_fields = ('name', 'name_en', 'industry', 'city', 'country', 'email', 'phone', 'website')
    list_editable = ('is_active',)
    readonly_fields = ('created_at', 'updated_at')
    fieldsets = (
        ('معلومات أساسية', {
            'fields': ('name', 'name_en', 'industry', 'company_type', 'is_active'),
        }),
        ('معلومات الاتصال', {
            'fields': ('phone', 'email', 'website'),
        }),
        ('العنوان', {
            'fields': ('address', 'city', 'country'),
            'classes': ('collapse',),
        }),
        ('معلومات مالية', {
            'fields': ('annual_revenue', 'employee_count'),
            'classes': ('collapse',),
        }),
        ('إدارة', {
            'fields': ('assigned_to', 'notes'),
        }),
        ('تواريخ', {
            'fields': ('created_at', 'updated_at'),
            'classes': ('collapse',),
        }),
    )


@admin.register(Contact)
class ContactAdmin(admin.ModelAdmin):
    list_display = (
        'first_name', 'last_name', 'email', 'company', 'company_account',
        'source', 'status', 'assigned_to',
    )
    list_filter = ('status', 'source', 'company_account')
    search_fields = (
        'first_name', 'last_name', 'email', 'company',
        'company_account__name', 'phone', 'mobile',
    )
    list_select_related = ('company_account', 'assigned_to')
    autocomplete_fields = ('company_account',)
    readonly_fields = ('created_at', 'updated_at')


class LeadActivityInline(admin.TabularInline):
    model = LeadActivity
    extra = 0
    fields = ('activity_type', 'subject', 'scheduled_at', 'completed', 'completed_by')
    readonly_fields = ('activity_type', 'subject', 'scheduled_at', 'completed', 'completed_by')
    can_delete = False


@admin.register(Lead)
class LeadAdmin(admin.ModelAdmin):
    list_display = ('title', 'contact', 'value', 'probability', 'status', 'pipeline_stage', 'assigned_to', 'expected_close_date')
    list_filter = ('status', 'pipeline_stage', 'source')
    search_fields = ('title', 'contact__first_name', 'contact__last_name', 'contact__company', 'contact__company_account__name')
    inlines = [LeadActivityInline]


@admin.register(LeadActivity)
class LeadActivityAdmin(admin.ModelAdmin):
    list_display = ('lead', 'activity_type', 'subject', 'scheduled_at', 'completed', 'completed_by', 'created_at')
    list_filter = ('activity_type', 'completed')
    search_fields = ('subject', 'description', 'lead__title')


@admin.register(CustomerSegment)
class CustomerSegmentAdmin(admin.ModelAdmin):
    list_display = ('name', 'customer_count', 'discount_percentage', 'is_active')
    list_filter = ('is_active',)
    search_fields = ('name', 'description')


class CampaignActivityInline(admin.TabularInline):
    model = CampaignActivity
    extra = 0
    fields = ('activity_type', 'contact', 'activity_date', 'description')
    readonly_fields = ('activity_type', 'contact', 'activity_date', 'description')
    can_delete = False


@admin.register(Campaign)
class CampaignAdmin(admin.ModelAdmin):
    list_display = ('name', 'campaign_type', 'status', 'start_date', 'end_date', 'budget', 'actual_cost', 'assigned_to')
    list_filter = ('status', 'campaign_type')
    search_fields = ('name', 'description', 'target_audience')
    inlines = [CampaignActivityInline]


@admin.register(CampaignActivity)
class CampaignActivityAdmin(admin.ModelAdmin):
    list_display = ('campaign', 'activity_type', 'contact', 'activity_date', 'created_at')
    list_filter = ('activity_type',)
    search_fields = ('description', 'campaign__name', 'contact__first_name', 'contact__last_name')


class QuotationItemInline(admin.TabularInline):
    model = QuotationItem
    extra = 0
    readonly_fields = ('subtotal',)
    fields = ('item_name', 'quantity', 'unit_price', 'subtotal')


@admin.register(Quotation)
class QuotationAdmin(admin.ModelAdmin):
    list_display = ('quote_number', 'company', 'contact', 'status', 'total_amount', 'valid_until', 'converted_to_order', 'created_at')
    list_filter = ('status', 'converted_to_order')
    search_fields = ('quote_number', 'company__name', 'contact__first_name', 'contact__last_name')
    readonly_fields = ('quote_number', 'total_amount', 'created_at', 'updated_at')
    inlines = [QuotationItemInline]


@admin.register(QuotationItem)
class QuotationItemAdmin(admin.ModelAdmin):
    list_display = ('quotation', 'item_name', 'quantity', 'unit_price', 'subtotal')
    search_fields = ('quotation__quote_number', 'item_name')


@admin.register(SLAPolicy)
class SLAPolicyAdmin(admin.ModelAdmin):
    list_display = ('name', 'priority', 'first_response_time', 'resolution_time', 'is_active', 'created_at')
    list_filter = ('priority', 'is_active')
    search_fields = ('name', 'description')


class TicketCommentInline(admin.TabularInline):
    model = TicketComment
    extra = 0
    readonly_fields = ('created_at',)
    fields = ('body', 'is_internal', 'created_by', 'created_at')
    can_delete = False


@admin.register(Ticket)
class TicketAdmin(admin.ModelAdmin):
    list_display = ('ticket_number', 'subject', 'contact', 'company', 'status', 'priority', 'category', 'assigned_to', 'created_at')
    list_filter = ('status', 'priority', 'category')
    search_fields = ('ticket_number', 'subject', 'contact__first_name', 'contact__last_name')
    readonly_fields = ('ticket_number', 'created_at', 'updated_at', 'resolved_at')
    inlines = [TicketCommentInline]


@admin.register(TicketComment)
class TicketCommentAdmin(admin.ModelAdmin):
    list_display = ('ticket', 'created_by', 'is_internal', 'created_at')
    list_filter = ('is_internal',)
    search_fields = ('body', 'ticket__ticket_number')


@admin.register(Commission)
class CommissionAdmin(admin.ModelAdmin):
    list_display = ('reference_number', 'salesperson', 'sale_type', 'commission_amount', 'status', 'period_year', 'period_month', 'created_at')
    list_filter = ('sale_type', 'status')
    search_fields = ('reference_number', 'salesperson__username', 'salesperson__first_name')
    readonly_fields = ('created_at', 'updated_at')
