"""
Pipeline and Sales Analytics API views for the CRM module.
Handles pipeline funnel data, sales forecasting, stage analytics, top reps, and lead source distribution.
"""

import logging
from decimal import Decimal
from datetime import date

from rest_framework import permissions, views
from rest_framework.response import Response
from django.db.models import Sum, Count, F, Avg, Q, Value, Case, When, DecimalField, DurationField, ExpressionWrapper
from django.db.models.functions import Coalesce, TruncMonth
from django.utils import timezone

from core.decorators import PermissionRequiredMixin

from .models import Lead
from .serializers import (
    PipelineFunnelSerializer,
    SalesForecastSerializer,
    SalesStageAnalyticsSerializer,
)
from users.models import User

logger = logging.getLogger(__name__)


# =============================================
# Pipeline Funnel View
# =============================================

class PipelineFunnelView(PermissionRequiredMixin, views.APIView):
    """GET: Pipeline funnel data aggregated by stage."""
    permission_module = 'crm'
    permission_action = 'view'


    def get(self, request):
        # Ordered stages for the funnel
        stage_order = ['lead', 'qualified', 'proposal', 'negotiation', 'closed_won', 'closed_lost']
        stage_labels = dict(Lead.PIPELINE_STAGE_CHOICES)

        # Single aggregated query instead of 18 queries
        pipeline_data = Lead.objects.values('pipeline_stage').annotate(
            count=Count('id'),
            total_value=Coalesce(Sum('value'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)),
            weighted_value=Coalesce(Sum(F('value') * F('probability') / 100), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2))
        ).order_by('pipeline_stage')

        pipeline_map = {p['pipeline_stage']: p for p in pipeline_data}

        funnel_data = []
        prev_count = None

        for stage in stage_order:
            data = pipeline_map.get(stage, {'count': 0, 'total_value': 0, 'weighted_value': 0})
            count = data['count']
            total_value = data['total_value']
            weighted_value = data['weighted_value']

            # Conversion rate between stages
            conversion_rate = None
            if prev_count is not None and prev_count > 0:
                conversion_rate = round((count / prev_count) * 100, 1)

            funnel_data.append({
                'stage': stage,
                'stage_display': stage_labels.get(stage, stage),
                'count': count,
                'total_value': total_value,
                'weighted_value': weighted_value,
                'conversion_rate': conversion_rate,
            })

            prev_count = count

        serializer = PipelineFunnelSerializer(funnel_data, many=True)
        return Response(serializer.data)


# =============================================
# Sales Forecast View
# =============================================

class SalesForecastView(PermissionRequiredMixin, views.APIView):
    """GET: Sales forecast for upcoming months."""
    permission_module = 'crm'
    permission_action = 'view'


    def get(self, request):
        try:
            months = int(request.query_params.get('months', 3))
        except (ValueError, TypeError):
            months = 3
        if months < 1 or months > 24:
            months = 3

        today = timezone.now().date()
        forecast_data = []

        for i in range(months):
            # Calculate target month
            target_month = today.month + i
            target_year = today.year
            while target_month > 12:
                target_month -= 12
                target_year += 1
            target_date = date(target_year, target_month, 1)

            # Start and end of target month
            if target_date.month == 12:
                end_date = target_date.replace(year=target_date.year + 1, month=1, day=1)
            else:
                end_date = target_date.replace(month=target_date.month + 1, day=1)

            leads_in_month = Lead.objects.filter(
                expected_close_date__gte=target_date,
                expected_close_date__lt=end_date,
                status__in=('new', 'contacted', 'qualified', 'proposal', 'negotiation'),
            )

            expected_value = leads_in_month.aggregate(
                total=Coalesce(
                    Sum(F('value') * F('probability') / 100),
                    Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
                )
            )['total']

            leads_count = leads_in_month.count()
            avg_probability = None
            if leads_count > 0:
                total_prob = leads_in_month.aggregate(
                    s=Coalesce(Sum('probability'), Value(0))
                )['s']
                avg_probability = round(total_prob / leads_count, 1)

            month_name = target_date.strftime('%Y-%m')

            forecast_data.append({
                'month': month_name,
                'expected_value': expected_value,
                'leads_count': leads_count,
                'avg_probability': avg_probability,
            })

        serializer = SalesForecastSerializer(forecast_data, many=True)
        return Response(serializer.data)


# =============================================
# Sales Stage Analytics View
# =============================================

class SalesStageAnalyticsView(PermissionRequiredMixin, views.APIView):
    """GET: Comprehensive pipeline stage analytics — avg days, win rate, avg deal value, loss reasons, monthly trend."""
    permission_module = 'crm'
    permission_action = 'view'


    def get(self, request):
        stage_order = ['lead', 'qualified', 'proposal', 'negotiation', 'closed_won', 'closed_lost']
        stage_labels = dict(Lead.PIPELINE_STAGE_CHOICES)

        # --- 1. Per-stage analytics ---
        stage_analytics = []

        # Single query for count and avg value per stage
        stage_aggregates = Lead.objects.values('pipeline_stage').annotate(
            count=Count('id'),
            avg_value=Coalesce(
                Avg('value'),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            ),
        )
        stage_map = {s['pipeline_stage']: s for s in stage_aggregates}

        # Single query for avg days per stage using DB-level computation
        stage_day_aggregates = Lead.objects.exclude(
            updated_at=F('created_at')
        ).values('pipeline_stage').annotate(
            avg_days=Avg(
                ExpressionWrapper(
                    F('updated_at') - F('created_at'),
                    output_field=DurationField()
                )
            )
        )
        stage_day_map = {s['pipeline_stage']: s['avg_days'] for s in stage_day_aggregates}

        # Overall win rate (single computation)
        total_all = Lead.objects.count()
        total_won = Lead.objects.filter(status='won').count()
        overall_win_rate = round((total_won / total_all) * 100, 1) if total_all > 0 else None

        for stage_key in stage_order:
            data = stage_map.get(stage_key, {'count': 0, 'avg_value': Decimal('0.00')})
            count = data['count']
            avg_deal_value = data['avg_value']

            # Average days in stage (from DB-level computation)
            avg_days = None
            if count > 0:
                avg_duration = stage_day_map.get(stage_key)
                if avg_duration is not None:
                    avg_days = round(avg_duration.total_seconds() / 86400, 1)

            # Win rate
            win_rate = None
            if stage_key in ('closed_won',):
                win_rate = overall_win_rate
            elif stage_key not in ('closed_lost',) and overall_win_rate is not None:
                win_rate = overall_win_rate

            stage_analytics.append({
                'stage': stage_key,
                'stage_display': stage_labels.get(stage_key, stage_key),
                'count': count,
                'avg_days_in_stage': avg_days,
                'win_rate': win_rate,
                'avg_deal_value': avg_deal_value,
            })

        # --- 2. Total lost value with reason breakdown ---
        lost_leads = Lead.objects.filter(status='lost')
        total_lost_value = lost_leads.aggregate(
            total=Coalesce(
                Sum('value'),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            )
        )['total']

        lost_reasons = lost_leads.values('lost_reason').annotate(
            count=Count('id'),
            total_value=Coalesce(
                Sum('value'),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            ),
        ).order_by('-total_value')

        lost_reasons_breakdown = []
        for lr in lost_reasons:
            reason = lr['lost_reason'] or 'غير محدد'
            lost_reasons_breakdown.append({
                'reason': reason,
                'count': lr['count'],
                'total_value': lr['total_value'],
            })

        # --- 3. Monthly sales trend (last 12 months) ---
        # Single TruncMonth aggregation query (was 24 queries → 1)
        today = timezone.now().date()
        # Compute start of month 11 months ago
        twelve_months_ago = today.replace(day=1)
        for _ in range(11):
            if twelve_months_ago.month == 1:
                twelve_months_ago = twelve_months_ago.replace(year=twelve_months_ago.year - 1, month=12)
            else:
                twelve_months_ago = twelve_months_ago.replace(month=twelve_months_ago.month - 1)

        monthly_data = Lead.objects.filter(
            updated_at__gte=twelve_months_ago,
            status__in=('won', 'lost'),
        ).annotate(month=TruncMonth('updated_at')).values('month', 'status').annotate(
            count=Count('id'),
            value=Coalesce(Sum('value'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)),
        )

        # Build lookup: {(month_date, status): {count, value}}
        month_lookup = {}
        for row in monthly_data:
            key = (row['month'].date() if hasattr(row['month'], 'date') else row['month'], row['status'])
            month_lookup[key] = {'count': row['count'], 'value': row['value']}

        # Generate all 12 months (including months with no data)
        monthly_trend = []
        for i in range(12):
            month_date = today.replace(day=1)
            for _ in range(11 - i):
                if month_date.month == 1:
                    month_date = month_date.replace(year=month_date.year - 1, month=12)
                else:
                    month_date = month_date.replace(month=month_date.month - 1)

            month_label = month_date.strftime('%Y-%m')

            won = month_lookup.get((month_date, 'won'), {'count': 0, 'value': Decimal('0.00')})
            lost = month_lookup.get((month_date, 'lost'), {'count': 0, 'value': Decimal('0.00')})

            won_count = won['count']
            won_value = won['value']
            lost_count = lost['count']
            lost_value = lost['value']

            monthly_trend.append({
                'month': month_label,
                'won_deals': won_count,
                'won_value': won_value,
                'lost_deals': lost_count,
                'lost_value': lost_value,
                'net_value': won_value - lost_value,
            })

        # --- Combine all analytics ---
        analytics_data = {
            'stage_analytics': stage_analytics,
            'total_lost_value': total_lost_value,
            'lost_reasons_breakdown': lost_reasons_breakdown,
            'monthly_sales_trend': monthly_trend,
        }

        serializer = SalesStageAnalyticsSerializer(analytics_data)
        return Response(serializer.data)


# =============================================
# Top Sales Reps View
# =============================================

class TopRepsView(PermissionRequiredMixin, views.APIView):
    """GET: Top sales reps by revenue (won deals, revenue, win rate)."""
    permission_module = 'crm'
    permission_action = 'view'


    def get(self, request):
        # Aggregate won leads by assigned rep
        won_aggregates = Lead.objects.filter(
            status='won',
            assigned_to__isnull=False,
        ).values('assigned_to').annotate(
            deals=Count('id'),
            revenue=Coalesce(
                Sum('value'),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            ),
        ).order_by('-revenue')[:10]

        # Aggregate total leads (not just won) per rep for win rate calculation
        total_aggregates = Lead.objects.filter(
            assigned_to__isnull=False,
        ).values('assigned_to').annotate(
            total_leads=Count('id'),
            won_leads=Count(
                Case(
                    When(status='won', then=1),
                )
            ),
        )
        total_map = {t['assigned_to']: t for t in total_aggregates}

        # Collect all user IDs needed
        user_ids = [w['assigned_to'] for w in won_aggregates]
        for uid in total_map:
            if uid not in user_ids:
                user_ids.append(uid)

        users_map = {
            u.id: u
            for u in User.objects.filter(id__in=user_ids)
        }

        reps_data = []
        for w in won_aggregates:
            user = users_map.get(w['assigned_to'])
            if not user:
                continue

            total = total_map.get(w['assigned_to'], {})
            total_leads = total.get('total_leads', 0)
            won_leads = total.get('won_leads', 0)

            win_rate = 0.0
            if total_leads > 0:
                win_rate = round((won_leads / total_leads) * 100, 1)

            reps_data.append({
                'name': user.get_full_name() or user.username,
                'deals': w['deals'],
                'revenue': float(w['revenue']),
                'win_rate': win_rate,
            })

        return Response(reps_data)


# =============================================
# Lead Source Distribution View
# =============================================

class LeadSourceDistributionView(PermissionRequiredMixin, views.APIView):
    """GET: Lead source analytics — count, conversions, revenue per source."""
    permission_module = 'crm'
    permission_action = 'view'


    def get(self, request):
        source_labels = dict(Lead.SOURCE_CHOICES)
        source_arabic_labels = dict(Lead.SOURCE_CHOICES)

        # Aggregate data by source
        source_aggregates = Lead.objects.values('source').annotate(
            leads=Count('id'),
            converted=Count(
                Case(
                    When(status='won', then=1),
                )
            ),
            revenue=Coalesce(
                Sum(
                    Case(
                        When(status='won', then=F('value')),
                        default=Value(0),
                        output_field=DecimalField(max_digits=14, decimal_places=2),
                    )
                ),
                Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)
            ),
        ).order_by('-leads')

        distribution_data = []
        for s in source_aggregates:
            source_key = s['source']
            display_name = source_labels.get(source_key, source_key or 'غير محدد')

            distribution_data.append({
                'name': display_name,
                'leads': s['leads'],
                'converted': s['converted'],
                'revenue': float(s['revenue']),
            })

        return Response({
            'sources': distribution_data,
            'labels': source_arabic_labels,
        })
