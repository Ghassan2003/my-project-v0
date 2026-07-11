"""
CRM reporting and export API views.
Handles dashboard stats, Excel export, ticket stats, and commission stats.
"""

import logging

from rest_framework import permissions, views, status
from rest_framework.response import Response
from django.db.models import Sum, Count, F, Q, Value, Avg, ExpressionWrapper, DecimalField, DurationField
from django.db.models.functions import Coalesce

from core.decorators import PermissionRequiredMixin

from .models import Contact, Company, Lead, LeadActivity, CustomerSegment, Campaign, Ticket, Commission
from .serializers import (
    CRMStatsSerializer,
    TicketStatsSerializer,
    CommissionStatsSerializer,
)

logger = logging.getLogger(__name__)


# =============================================
# CRM Dashboard Stats
# =============================================

class CRMStatsView(PermissionRequiredMixin, views.APIView):
    """GET: CRM dashboard statistics."""
    permission_module = 'crm'
    permission_action = 'view'


    def get(self, request):
        # Query 1: Contact stats (was 2 queries → 1)
        contact_agg = Contact.objects.aggregate(
            total_contacts=Count('id'),
            active_contacts=Count('id', filter=Q(status='active')),
        )

        # Query 2: Lead stats — all counts + sums in one query (was 7 queries → 1)
        active_statuses = ('new', 'contacted', 'qualified', 'proposal', 'negotiation')
        lead_agg = Lead.objects.aggregate(
            total_leads=Count('id'),
            active_leads=Count('id', filter=Q(status__in=active_statuses)),
            won_leads=Count('id', filter=Q(status='won')),
            lost_leads=Count('id', filter=Q(status='lost')),
            won_revenue=Coalesce(
                Sum('value', filter=Q(status='won')),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            ),
            total_pipeline_value=Coalesce(
                Sum('value', filter=Q(status__in=active_statuses)),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            ),
            weighted_pipeline_value=Coalesce(
                Sum(F('value') * F('probability') / 100, filter=Q(status__in=active_statuses)),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            ),
        )

        # Query 3: Campaign stats (was 4 queries → 1)
        campaign_agg = Campaign.objects.aggregate(
            total_campaigns=Count('id'),
            active_campaigns=Count('id', filter=Q(status='active')),
            total_budget=Coalesce(
                Sum('budget'),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            ),
            total_actual_cost=Coalesce(
                Sum('actual_cost'),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            ),
        )

        # Query 4: CustomerSegment count
        total_segments = CustomerSegment.objects.count()

        # Query 5: Activity stats (was 2 queries → 1)
        activity_agg = LeadActivity.objects.aggregate(
            pending_activities=Count('id', filter=Q(completed=False)),
            completed_activities=Count('id', filter=Q(completed=True)),
        )

        stats = {
            **contact_agg,
            **lead_agg,
            **campaign_agg,
            'total_segments': total_segments,
            **activity_agg,
        }

        serializer = CRMStatsSerializer(stats)
        return Response(serializer.data)


# =============================================
# CRM Data Export
# =============================================

class CRMExportView(PermissionRequiredMixin, views.APIView):
    """GET: Export CRM data to Excel."""
    permission_module = 'crm'
    permission_action = 'export'


    def get(self, request):
        from core.utils import export_to_excel

        export_type = self.request.query_params.get('type', 'leads')

        if export_type == 'contacts':
            queryset = Contact.objects.select_related('assigned_to', 'company_account').order_by('-created_at')
            columns = [
                ('full_name', 'الاسم الكامل', 30),
                ('email', 'البريد الإلكتروني', 30),
                ('phone', 'الهاتف', 18),
                ('mobile', 'الهاتف المحمول', 18),
                ('company', 'الشركة', 25),
                ('position', 'المنصب', 25),
                ('source', 'المصدر', 20),
                ('status', 'الحالة', 15),
                ('assigned_to', 'مسند إلى', 20),
                ('created_at', 'تاريخ الإنشاء', 20),
            ]
            data = []
            for c in queryset:
                company_name = c.company_account.name if c.company_account else c.company
                data.append({
                    'full_name': f'{c.first_name} {c.last_name}',
                    'email': c.email,
                    'phone': c.phone,
                    'mobile': c.mobile,
                    'company': company_name,
                    'position': c.position,
                    'source': c.get_source_display() if c.source else '',
                    'status': c.get_status_display(),
                    'assigned_to': c.assigned_to.username if c.assigned_to else '',
                    'created_at': str(c.created_at.date()) if c.created_at else '',
                })
            return export_to_excel(data, columns, 'جهات الاتصال', 'contacts.xlsx')
        elif export_type == 'companies':
            queryset = Company.objects.select_related('assigned_to').order_by('-created_at')
            columns = [
                ('name', 'اسم الشركة', 30),
                ('name_en', 'الاسم بالإنجليزية', 30),
                ('industry', 'القطاع الصناعي', 25),
                ('city', 'المدينة', 20),
                ('country', 'البلد', 20),
                ('company_type', 'نوع الشركة', 15),
                ('annual_revenue', 'الإيرادات السنوية', 18),
                ('employee_count', 'عدد الموظفين', 12),
                ('phone', 'الهاتف', 18),
                ('email', 'البريد الإلكتروني', 30),
                ('is_active', 'نشط', 8),
                ('assigned_to', 'مسند إلى', 20),
                ('created_at', 'تاريخ الإنشاء', 20),
            ]
            data = []
            for c in queryset:
                data.append({
                    'name': c.name,
                    'name_en': c.name_en,
                    'industry': c.industry,
                    'city': c.city,
                    'country': c.country,
                    'company_type': c.get_company_type_display(),
                    'annual_revenue': str(c.annual_revenue),
                    'employee_count': c.employee_count,
                    'phone': c.phone,
                    'email': c.email,
                    'is_active': 'نعم' if c.is_active else 'لا',
                    'assigned_to': c.assigned_to.username if c.assigned_to else '',
                    'created_at': str(c.created_at.date()) if c.created_at else '',
                })
            return export_to_excel(data, columns, 'الشركات', 'companies.xlsx')
        else:
            queryset = Lead.objects.select_related('contact', 'assigned_to').order_by('-created_at')
            columns = [
                ('title', 'العنوان', 30),
                ('contact_name', 'جهة الاتصال', 25),
                ('contact_email', 'البريد الإلكتروني', 25),
                ('value', 'القيمة', 15),
                ('probability', 'نسبة الاحتمالية', 15),
                ('weighted_value', 'القيمة المرجحة', 15),
                ('expected_close_date', 'تاريخ الإغلاق المتوقع', 18),
                ('status', 'الحالة', 15),
                ('pipeline_stage', 'مرحلة خط المبيعات', 20),
                ('assigned_to', 'مسند إلى', 20),
                ('source', 'المصدر', 20),
                ('created_at', 'تاريخ الإنشاء', 20),
            ]
            data = []
            for l in queryset:
                data.append({
                    'title': l.title,
                    'contact_name': f'{l.contact.first_name} {l.contact.last_name}' if l.contact else '',
                    'contact_email': l.contact.email if l.contact else '',
                    'value': str(l.value),
                    'probability': f'{l.probability}%',
                    'weighted_value': str(l.value * l.probability / 100) if l.value and l.probability else '0.00',
                    'expected_close_date': str(l.expected_close_date) if l.expected_close_date else '',
                    'status': l.get_status_display(),
                    'pipeline_stage': l.get_pipeline_stage_display(),
                    'assigned_to': l.assigned_to.username if l.assigned_to else '',
                    'source': l.get_source_display() if l.source else '',
                    'created_at': str(l.created_at.date()) if l.created_at else '',
                })
            return export_to_excel(data, columns, 'فرص البيع', 'leads.xlsx')


# =============================================
# Ticket Stats
# =============================================

class TicketStatsView(PermissionRequiredMixin, views.APIView):
    """GET: Ticket statistics — count by status, avg resolution time."""
    permission_module = 'crm'
    permission_action = 'view'


    def get(self, request):
        # Count by status
        status_counts = Ticket.objects.values('status').annotate(
            count=Count('id')
        )
        status_map = {s['status']: s['count'] for s in status_counts}

        # Average resolution time (in minutes) — DB-level computation
        avg_resolution_time = None
        resolved_tickets = Ticket.objects.filter(
            status='resolved',
            resolved_at__isnull=False,
        )
        resolved_count = resolved_tickets.count()
        if resolved_count > 0:
            avg_seconds = resolved_tickets.aggregate(
                avg_diff=Avg(
                    ExpressionWrapper(
                        F('resolved_at') - F('created_at'),
                        output_field=DurationField()
                    )
                )
            )['avg_diff']
            if avg_seconds is not None:
                avg_resolution_time = round(avg_seconds.total_seconds() / 60, 1)

        # Count by priority
        priority_counts = Ticket.objects.values('priority').annotate(
            count=Count('id')
        )
        priority_labels = dict(Ticket.PRIORITY_CHOICES)
        tickets_by_priority = {
            priority_labels.get(p['priority'], p['priority']): p['count']
            for p in priority_counts
        }

        # Count by category
        category_counts = Ticket.objects.values('category').annotate(
            count=Count('id')
        )
        category_labels = dict(Ticket.CATEGORY_CHOICES)
        tickets_by_category = {
            category_labels.get(c['category'], c['category']): c['count']
            for c in category_counts
        }

        stats_data = {
            'total_tickets': Ticket.objects.count(),
            'new_tickets': status_map.get('new', 0),
            'in_progress_tickets': status_map.get('in_progress', 0),
            'pending_customer_tickets': status_map.get('pending_customer', 0),
            'resolved_tickets': status_map.get('resolved', 0),
            'closed_tickets': status_map.get('closed', 0),
            'reopened_tickets': status_map.get('reopened', 0),
            'avg_resolution_time_minutes': avg_resolution_time,
            'tickets_by_priority': tickets_by_priority,
            'tickets_by_category': tickets_by_category,
        }

        serializer = TicketStatsSerializer(stats_data)
        return Response(serializer.data)


# =============================================
# Commission Stats
# =============================================

class CommissionStatsView(PermissionRequiredMixin, views.APIView):
    """GET: Commission statistics — totals by status, breakdown by period."""
    permission_module = 'crm'
    permission_action = 'view'


    def get(self, request):
        # Totals by status
        total_pending = Commission.objects.filter(status='pending').aggregate(
            total=Coalesce(
                Sum('commission_amount'),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            )
        )['total']

        total_approved = Commission.objects.filter(status='approved').aggregate(
            total=Coalesce(
                Sum('commission_amount'),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            )
        )['total']

        total_paid = Commission.objects.filter(status='paid').aggregate(
            total=Coalesce(
                Sum('commission_amount'),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            )
        )['total']

        total_cancelled = Commission.objects.filter(status='cancelled').aggregate(
            total=Coalesce(
                Sum('commission_amount'),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            )
        )['total']

        total_all = Commission.objects.aggregate(
            total=Coalesce(
                Sum('commission_amount'),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            )
        )['total']

        # Breakdown by period
        period_year = self.request.query_params.get('period_year')
        period_month = self.request.query_params.get('period_month')

        by_period = []
        if period_year:
            try:
                period_year = int(period_year)
            except (ValueError, TypeError):
                return Response(
                    {'error': 'قيمة period_year غير صالحة'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            queryset = Commission.objects.filter(period_year=period_year)
            if period_month:
                try:
                    period_month_int = int(period_month)
                except (ValueError, TypeError):
                    return Response(
                        {'error': 'قيمة period_month غير صالحة'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                queryset = queryset.filter(period_month=period_month_int)

            period_aggregates = queryset.values('period_month').annotate(
                pending=Coalesce(
                    Sum('commission_amount', filter=Q(status='pending')),
                    Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
                ),
                approved=Coalesce(
                    Sum('commission_amount', filter=Q(status='approved')),
                    Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
                ),
                paid=Coalesce(
                    Sum('commission_amount', filter=Q(status='paid')),
                    Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
                ),
            ).order_by('period_month')

            for p in period_aggregates:
                by_period.append({
                    'month': p['period_month'],
                    'pending': str(p['pending']),
                    'approved': str(p['approved']),
                    'paid': str(p['paid']),
                })

        stats_data = {
            'total_pending': total_pending,
            'total_approved': total_approved,
            'total_paid': total_paid,
            'total_cancelled': total_cancelled,
            'total_all': total_all,
            'by_period': by_period,
        }

        serializer = CommissionStatsSerializer(stats_data)
        return Response(serializer.data)
