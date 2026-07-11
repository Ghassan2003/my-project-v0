"""
Core views - System info, Dashboard API, Reports API, Backup.
"""

import logging

from rest_framework import views, status, permissions
from rest_framework.response import Response
from django.http import HttpResponse
from django.db.models import Sum, Count, Q, Avg, F, DecimalField, Value, Case, When
from django.db.models.functions import Coalesce, TruncMonth, TruncDate
from django.utils import timezone
from django.views.decorators.cache import cache_page
from django.utils.decorators import method_decorator
from datetime import timedelta

from users.permissions import IsAdmin

from core.utils import sanitize_filename

logger = logging.getLogger(__name__)


class HealthCheckView(views.APIView):
    """GET: Lightweight health check for load balancers and monitoring."""
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response({
            "status": "healthy",
            "service": "riadah-erp-backend",
            "version": "2.0.0",
        })


class SystemInfoView(views.APIView):
    """GET: System information. Admin-only."""
    permission_classes = [permissions.IsAuthenticated, IsAdmin]

    def get(self, request):
        if not request.user.is_staff:
            return Response({'error': 'غير مسموح'}, status=403)
        from django.contrib.auth import get_user_model
        User = get_user_model()
        try:
            info = {
                'version': '2.0.0',
                'total_users': User.objects.count(),
                'active_users': User.objects.filter(is_active=True).count(),
            }
            return Response(info)
        except Exception as e:
            logger.error('SystemInfoView error: %s', e, exc_info=True)
            return Response({'error': 'حدث خطأ في الخادم'}, status=500)


class SystemBackupView(views.APIView):
    """POST: Create database backup."""
    permission_classes = [IsAdmin]

    SKIP_PREFIXES = ('django.', 'rest_framework', 'corsheaders', 'channels',
                     'daphne', 'whitenoise', 'django_celery_beat', 'rest_framework_simplejwt')

    def post(self, request):
        import zipfile
        import json
        from io import BytesIO
        from datetime import datetime
        from django.core.management import call_command
        from django.conf import settings
        from django.apps import apps as django_apps

        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        filename = f'erp_backup_{timestamp}.zip'

        try:
            local_apps = [
                app for app in settings.INSTALLED_APPS
                if not app.startswith(self.SKIP_PREFIXES)
            ]
            models_to_dump = []
            for app_label in local_apps:
                try:
                    app_config = django_apps.get_app_config(app_label)
                    for model in app_config.get_models():
                        models_to_dump.append(f'{app_label}.{model.__name__}')
                except LookupError:
                    pass

            buffer = BytesIO()
            with zipfile.ZipFile(buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
                out = BytesIO()
                call_command('dumpdata', *models_to_dump, '--indent=2', stdout=out)
                out.seek(0)
                zf.writestr(f'erp_backup_{timestamp}.json', out.read().decode('utf-8'))

            buffer.seek(0)
            response = HttpResponse(buffer, content_type='application/zip')
            response['Content-Disposition'] = f'attachment; filename="{filename}"'
            return response
        except Exception as e:
            logger.error('Backup failed: %s', e, exc_info=True)
            return Response({'error': 'فشل إنشاء النسخة الاحتياطية. يرجى المحاولة لاحقاً.'}, status=500)


@method_decorator(cache_page(300), name='get')
class DashboardStatsView(views.APIView):
    """GET: Dashboard statistics with date filtering."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        date_from = request.query_params.get('date_from')
        date_to = request.query_params.get('date_to')

        # Sales stats
        from sales.models import SalesOrder
        sales_qs = SalesOrder.objects.all()
        if date_from: sales_qs = sales_qs.filter(order_date__gte=date_from)
        if date_to: sales_qs = sales_qs.filter(order_date__lte=date_to)

        total_orders = sales_qs.count()
        total_sales = sales_qs.aggregate(
            t=Coalesce(Sum('total_amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']
        confirmed_orders = sales_qs.filter(status='confirmed').count()
        # الطلبات المسودة (قيد الانتظار) - لا يوجد status='pending' في النظام
        pending_orders = sales_qs.filter(status='draft').count()

        # Monthly sales for chart (last 12 months) - single TruncMonth query
        twelve_months_ago = timezone.now() - timedelta(days=365)
        monthly_sales_qs = SalesOrder.objects.filter(
            status__in=['confirmed', 'delivered'],
            order_date__gte=twelve_months_ago
        ).annotate(
            month=TruncMonth('order_date')
        ).values('month').annotate(
            total=Coalesce(Sum('total_amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        ).order_by('month')
        monthly_sales = [{'month': m['month'].strftime('%Y-%m'), 'total': float(m['total'])} for m in monthly_sales_qs]

        # Purchases stats
        from purchases.models import PurchaseOrder
        purchase_qs = PurchaseOrder.objects.all()
        if date_from: purchase_qs = purchase_qs.filter(order_date__gte=date_from)
        if date_to: purchase_qs = purchase_qs.filter(order_date__lte=date_to)
        total_purchases = purchase_qs.aggregate(
            t=Coalesce(Sum('total_amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']

        # HR stats
        from hr.models import Employee
        total_employees = Employee.objects.filter(is_active=True).count()
        total_salary = Employee.objects.filter(is_active=True).aggregate(
            t=Coalesce(Sum('salary'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']

        # Projects stats
        from projects.models import Project
        active_projects = Project.objects.filter(status__in=['active']).count()
        total_projects = Project.objects.count()

        # Accounting stats
        from accounting.models import Account, JournalEntry, AccountType
        total_revenue = Account.objects.filter(account_type=AccountType.INCOME).aggregate(
            t=Coalesce(Sum('current_balance'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']
        total_expenses = Account.objects.filter(account_type=AccountType.EXPENSE).aggregate(
            t=Coalesce(Sum('current_balance'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']

        # Order status distribution
        status_dist = sales_qs.values('status').annotate(count=Count('id'))

        # Recent orders
        recent_orders = SalesOrder.objects.select_related('customer').order_by('-created_at')[:5]
        recent_data = []
        for o in recent_orders:
            recent_data.append({
                'id': o.id,
                'order_number': o.order_number,
                'customer': o.customer.name if o.customer else '',
                'total': float(o.total_amount),
                'status': o.status,
                'date': str(o.order_date) if o.order_date else '',
            })

        data = {
            'sales': {
                'total_orders': total_orders,
                'total_sales': float(total_sales),
                'confirmed_orders': confirmed_orders,
                'pending_orders': pending_orders,
                'monthly_sales': monthly_sales,
                'status_distribution': list(status_dist),
                'recent_orders': recent_data,
            },
            'purchases': {
                'total_purchases': float(total_purchases),
            },
            'hr': {
                'total_employees': total_employees,
                'total_salary': float(total_salary),
            },
            'projects': {
                'total_projects': total_projects,
                'active_projects': active_projects,
            },
            'accounting': {
                'total_revenue': float(total_revenue),
                'total_expenses': float(total_expenses),
                'net_profit': float(total_revenue) - float(total_expenses),
            },
        }
        return Response(data)


@method_decorator(cache_page(30), name='get')
class DashboardLiveStatsView(views.APIView):
    """GET: Lightweight live stats for dashboard auto-refresh."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        today = timezone.now().date()

        # Orders today
        from sales.models import SalesOrder
        orders_today = SalesOrder.objects.filter(order_date=today).count()
        # الطلبات المسودة (قيد الانتظار) - لا يوجد status='pending' في النظام
        pending_orders = SalesOrder.objects.filter(status='draft').count()

        # Revenue this month (confirmed orders this month)
        revenue_this_month = SalesOrder.objects.filter(
            order_date__year=today.year,
            order_date__month=today.month,
            status='confirmed',
        ).aggregate(
            t=Coalesce(Sum('total_amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']

        # Recent notifications count (unread)
        from notifications.models import Notification
        unread_notifications = Notification.objects.filter(recipient=request.user, is_read=False).count()

        # Active users count
        from django.contrib.auth import get_user_model
        User = get_user_model()
        active_users = User.objects.filter(is_active=True).count()

        # Recent activity (last 10 audit log entries) — formatted for AnalyticsPage
        from auditlog.models import AuditLog

        # Map actions to Arabic-friendly types and colors
        ACTION_TYPE_MAP = {
            'create': ('order', 'bg-emerald-100 dark:bg-emerald-900/30'),
            'update': ('customer', 'bg-blue-100 dark:bg-blue-900/30'),
            'delete': ('alert', 'bg-red-100 dark:bg-red-900/30'),
            'login': ('customer', 'bg-purple-100 dark:bg-purple-900/30'),
        }
        MODEL_TYPE_MAP = {
            'salesorder': 'order',
            'purchaseorder': 'order',
            'invoice': 'invoice',
            'customer': 'customer',
            'employee': 'customer',
            'product': 'product',
        }

        recent_activity = []
        for log in AuditLog.objects.select_related('user').order_by('-created_at')[:10]:
            action_lower = (log.action or '').lower()
            model_lower = (log.model_name or '').lower().replace(' ', '')
            activity_type, activity_color = ACTION_TYPE_MAP.get(action_lower, ('alert', 'bg-gray-100 dark:bg-gray-700'))
            # Override type based on model
            for model_key, model_type in MODEL_TYPE_MAP.items():
                if model_key in model_lower:
                    activity_type = model_type
                    break

            user_name = ''
            if log.user:
                user_name = log.user.get_full_name() or log.user.username

            # Build readable text from action + model + object
            action_ar = {
                'create': 'إنشاء',
                'update': 'تعديل',
                'delete': 'حذف',
                'login': 'تسجيل دخول',
            }.get(action_lower, log.action or 'عملية')

            model_ar = {
                'salesorder': 'طلب بيع',
                'purchaseorder': 'طلب شراء',
                'invoice': 'فاتورة',
                'customer': 'عميل',
                'employee': 'موظف',
                'product': 'منتج',
                'account': 'حساب',
                'journalentry': 'قيد يومية',
            }.get(model_lower, log.model_name or 'سجل')

            obj_repr = log.object_repr or ''
            text = f'{user_name} — {action_ar} {model_ar}'
            if obj_repr and action_lower != 'login':
                text += f': {obj_repr}'

            # Format time relative to now
            log_time = log.created_at
            if log_time:
                now_dt = timezone.now()
                time_diff = now_dt - log_time
                if time_diff.total_seconds() < 60:
                    time_str = 'الآن'
                elif time_diff.total_seconds() < 3600:
                    time_str = f'منذ {int(time_diff.total_seconds() / 60)} دقيقة'
                elif time_diff.total_seconds() < 86400:
                    time_str = f'منذ {int(time_diff.total_seconds() / 3600)} ساعة'
                else:
                    time_str = f'منذ {int(time_diff.total_seconds() / 86400)} يوم'
            else:
                time_str = ''

            recent_activity.append({
                'id': log.id,
                'type': activity_type,
                'text': text,
                'time': time_str,
                'color': activity_color,
            })

        # Sparkline data: last 7 days orders
        # NOTE: order_date is already a DateField, so .values('order_date')
        #       is sufficient — no TruncDate needed (avoids SQLite + USE_TZ crash).
        seven_days_ago = today - timedelta(days=6)
        sparkline_qs = SalesOrder.objects.filter(
            order_date__gte=seven_days_ago
        ).values('order_date').annotate(
            count=Count('id')
        ).order_by('order_date')
        sparkline_orders = [{'day': str(d['order_date']), 'count': d['count']} for d in sparkline_qs]

        return Response({
            'orders_today': orders_today,
            'pending_orders': pending_orders,
            'revenue_this_month': float(revenue_this_month),
            'unread_notifications': unread_notifications,
            'active_users': active_users,
            'recent_activity': recent_activity,
            'sparkline_orders': sparkline_orders,
            'timestamp': timezone.now().isoformat(),
        })


# ====== PDF Report Views ======

class PDFReportView(views.APIView):
    """Generic PDF report generator for all modules."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, module):
        from core.reports import (
            generate_sales_report,
            generate_purchases_report, generate_employees_report,
            generate_projects_report,
        )

        date_from = request.query_params.get('date_from')
        date_to = request.query_params.get('date_to')
        search = request.query_params.get('search', '')
        filters = {'date_from': date_from, 'date_to': date_to, 'search': search}

        if module == 'sales':
            from sales.models import SalesOrder
            qs = SalesOrder.objects.select_related('customer')
            if date_from: qs = qs.filter(order_date__gte=date_from)
            if date_to: qs = qs.filter(order_date__lte=date_to)
            data = [{
                'order_number': o.order_number,
                'customer_name': o.customer.name if o.customer else '',
                'order_date': str(o.order_date) if o.order_date else '',
                'status': o.status,
                'total_amount': float(o.total_amount),
            } for o in qs]
            pdf = generate_sales_report(data, filters)
            filename = 'sales_report.pdf'

        elif module == 'purchases':
            from purchases.models import PurchaseOrder
            qs = PurchaseOrder.objects.select_related('supplier')
            if date_from: qs = qs.filter(order_date__gte=date_from)
            if date_to: qs = qs.filter(order_date__lte=date_to)
            data = [{
                'order_number': o.order_number,
                'supplier_name': o.supplier.name if o.supplier else '',
                'order_date': str(o.order_date) if o.order_date else '',
                'status': o.status,
                'total_amount': float(o.total_amount),
            } for o in qs]
            pdf = generate_purchases_report(data, filters)
            filename = 'purchases_report.pdf'

        elif module == 'employees':
            from hr.models import Employee
            qs = Employee.objects.select_related('department')
            data = [{
                'employee_number': e.employee_number,
                'first_name': e.first_name,
                'last_name': e.last_name,
                'department_name': e.department.name if e.department else '',
                'position': e.position or '',
                'salary': float(e.salary),
                'is_active': e.is_active,
            } for e in qs]
            pdf = generate_employees_report(data, filters)
            filename = 'employees_report.pdf'

        elif module == 'projects':
            from projects.models import Project
            qs = Project.objects.select_related('customer')
            data = [{
                'name': p.name,
                'customer_name': p.customer.name if p.customer else '',
                'status': p.status,
                'budget': float(p.budget or 0),
                'spent': float(p.spent or 0),
            } for p in qs]
            pdf = generate_projects_report(data, filters)
            filename = 'projects_report.pdf'

        else:
            return Response({'error': 'وحدة غير معروفة'}, status=400)

        response = HttpResponse(pdf, content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename="{filename}"'
        return response


class CashFlowPDFView(views.APIView):
    """GET: Generate cash flow statement PDF."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from core.reports import generate_cash_flow_statement
        date_from = request.query_params.get('date_from')
        date_to = request.query_params.get('date_to')
        pdf = generate_cash_flow_statement(date_from, date_to)
        response = HttpResponse(pdf, content_type='application/pdf')
        response['Content-Disposition'] = 'attachment; filename="cash_flow_statement.pdf"'
        return response


class EnhancedIncomeStatementPDFView(views.APIView):
    """GET: Enhanced income statement PDF."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from core.reports import generate_enhanced_income_statement
        date_from = request.query_params.get('date_from')
        date_to = request.query_params.get('date_to')
        pdf = generate_enhanced_income_statement(date_from, date_to)
        response = HttpResponse(pdf, content_type='application/pdf')
        response['Content-Disposition'] = 'attachment; filename="income_statement.pdf"'
        return response


class EnhancedBalanceSheetPDFView(views.APIView):
    """GET: Enhanced balance sheet PDF."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from core.reports import generate_enhanced_balance_sheet
        date_to = request.query_params.get('date_to')
        pdf = generate_enhanced_balance_sheet(date_to)
        response = HttpResponse(pdf, content_type='application/pdf')
        response['Content-Disposition'] = 'attachment; filename="balance_sheet.pdf"'
        return response


@method_decorator(cache_page(900), name='get')
class CashFlowAPIView(views.APIView):
    """GET: Cash flow statement data (JSON)."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from accounting.models import Account, JournalEntry, AccountType, Transaction

        date_from = request.query_params.get('date_from')
        date_to = request.query_params.get('date_to')

        entries = JournalEntry.objects.filter(is_posted=True)
        if date_from: entries = entries.filter(entry_date__gte=date_from)
        if date_to: entries = entries.filter(entry_date__lte=date_to)

        def calc_balance(queryset):
            """Calculate net balance from a Transaction queryset (credit - debit)."""
            result = queryset.aggregate(
                debit=Coalesce(Sum(Case(
                    When(transaction_type='debit', then=F('amount')),
                    output_field=DecimalField(max_digits=16, decimal_places=2)
                )), Value(0, output_field=DecimalField(max_digits=16, decimal_places=2))),
                credit=Coalesce(Sum(Case(
                    When(transaction_type='credit', then=F('amount')),
                    output_field=DecimalField(max_digits=16, decimal_places=2)
                )), Value(0, output_field=DecimalField(max_digits=16, decimal_places=2)))
            )
            return float(result['credit'] - result['debit'])

        # Bulk queries by account type (4 queries instead of N*2 per account)
        operating_in = max(0.0, calc_balance(Transaction.objects.filter(
            journal_entry__in=entries, account__account_type=AccountType.INCOME, account__is_active=True
        )))

        operating_out = max(0.0, -calc_balance(Transaction.objects.filter(
            journal_entry__in=entries, account__account_type=AccountType.EXPENSE, account__is_active=True
        )))

        investing = -calc_balance(Transaction.objects.filter(
            journal_entry__in=entries, account__account_type=AccountType.ASSET, account__is_active=True
        ))

        financing = calc_balance(Transaction.objects.filter(
            journal_entry__in=entries, account__account_type__in=[AccountType.LIABILITY, AccountType.EQUITY], account__is_active=True
        ))

        return Response({
            'operating_in': float(operating_in),
            'operating_out': float(operating_out),
            'net_operating': float(operating_in - operating_out),
            'investing': float(investing),
            'financing': float(financing),
            'net_cash_flow': float((operating_in - operating_out) + investing + financing),
        })


# ====== Advanced Analytics Views ======

@method_decorator(cache_page(900), name='get')
class SalesAnalyticsView(views.APIView):
    """GET /api/reports/sales-analytics/ - Monthly sales, top products, customer categories."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            date_from = request.query_params.get('date_from')
            date_to = request.query_params.get('date_to')

            from sales.models import SalesOrder, SalesOrderItem

            # Monthly sales comparison (this year vs last year) - 2 bulk TruncMonth queries
            now = timezone.now()
            current_year = now.year

            this_year_sales = SalesOrder.objects.filter(
                status='confirmed',
                order_date__year=current_year
            ).annotate(month=TruncMonth('order_date')).values('month').annotate(
                total=Coalesce(Sum('total_amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
            ).order_by('month')

            last_year_sales = SalesOrder.objects.filter(
                status='confirmed',
                order_date__year=current_year - 1
            ).annotate(month=TruncMonth('order_date')).values('month').annotate(
                total=Coalesce(Sum('total_amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
            ).order_by('month')

            # Build comparison from the two querysets
            this_year_map = {m['month'].strftime('%Y-%m'): float(m['total']) for m in this_year_sales}
            last_year_map = {m['month'].strftime('%Y-%m'): float(m['total']) for m in last_year_sales}

            # Count orders per month (confirmed)
            this_year_orders_qs = SalesOrder.objects.filter(
                status='confirmed',
                order_date__year=current_year
            ).annotate(month=TruncMonth('order_date')).values('month').annotate(
                orders=Count('id')
            ).order_by('month')
            this_year_orders_map = {m['month'].strftime('%Y-%m'): int(m['orders']) for m in this_year_orders_qs}

            monthly_comparison = []
            prev_sales = 0.0
            for i in range(11, -1, -1):
                month_date = now - timedelta(days=i * 30)
                month_start = month_date.replace(day=1)
                month_label = month_start.strftime('%Y-%m')
                this_year_val = this_year_map.get(month_label, 0.0)
                orders_count = this_year_orders_map.get(month_label, 0)

                # Determine trend based on previous month
                trend = 'neutral'
                if prev_sales > 0:
                    if this_year_val > prev_sales:
                        trend = 'up'
                    elif this_year_val < prev_sales:
                        trend = 'down'

                monthly_comparison.append({
                    'month': month_label,
                    'sales': this_year_val,
                    'orders': orders_count,
                    'lastYear': last_year_map.get(f'{month_start.year - 1}-{month_start.strftime("%m")}', 0.0),
                })
                prev_sales = this_year_val

            # Top products by sales volume — with fields expected by AnalyticsPage
            top_products_qs = SalesOrderItem.objects.filter(
                order__status='confirmed'
            ).values(
                'product_name',
            ).annotate(
                units=Coalesce(Sum('quantity'), Value(0)),
                revenue=Coalesce(Sum(F('quantity') * F('unit_price')), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2)),
            ).order_by('-units')[:10]

            top_products_data = []
            for idx, p in enumerate(top_products_qs):
                # Determine trend: compare with next product (lower ranked)
                trend = 'neutral'
                if idx > 0 and top_products_qs[idx - 1]['revenue'] != p['revenue']:
                    trend = 'down'
                top_products_data.append({
                    'id': idx + 1,
                    'name': p['product_name'] or f'منتج {idx + 1}',
                    'category': '',
                    'units': int(p['units']),
                    'revenue': float(p['revenue']),
                    'trend': trend,
                })

            # Customer order distribution (top customers by order count)
            customer_dist = SalesOrder.objects.filter(status='confirmed').values(
                'customer__name'
            ).annotate(count=Count('id')).order_by('-count')[:5]

            customer_categories = [
                {'name': c['customer__name'] or 'غير محدد', 'value': c['count']}
                for c in customer_dist
            ]

            return Response({
                'monthly_comparison': monthly_comparison,
                'top_products': top_products_data,
                'customer_categories': customer_categories,
            })
        except Exception as e:
            logger.exception('SalesAnalyticsView.get failed')
            return Response({'error': 'حدث خطأ في الخادم'}, status=500)


@method_decorator(cache_page(900), name='get')
class FinancialAnalyticsView(views.APIView):
    """GET /api/reports/financial-analytics/ - Income/expenses, margins, KPIs."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            from accounting.models import Account, AccountType, Transaction
            date_from = request.query_params.get('date_from')
            date_to = request.query_params.get('date_to')

            # Total revenue and expenses
            total_revenue = Account.objects.filter(account_type=AccountType.INCOME, is_active=True).aggregate(
                t=Coalesce(Sum('current_balance'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
            )['t']
            total_expenses = Account.objects.filter(account_type=AccountType.EXPENSE, is_active=True).aggregate(
                t=Coalesce(Sum('current_balance'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
            )['t']

            total_assets = Account.objects.filter(account_type=AccountType.ASSET, is_active=True).aggregate(
                t=Coalesce(Sum('current_balance'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
            )['t']
            total_liabilities = Account.objects.filter(account_type=AccountType.LIABILITY, is_active=True).aggregate(
                t=Coalesce(Sum('current_balance'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
            )['t']

            net_profit = float(total_revenue) - float(total_expenses)
            gross_margin = (net_profit / float(total_revenue) * 100) if float(total_revenue) > 0 else 0
            current_ratio = float(total_assets) / float(total_liabilities) if float(total_liabilities) > 0 else 0

            # Monthly income/expenses for chart - single TruncMonth query on Transaction
            twelve_months_ago = timezone.now() - timedelta(days=365)
            monthly_data = Transaction.objects.filter(
                journal_entry__is_posted=True,
                journal_entry__entry_date__gte=twelve_months_ago
            ).annotate(month=TruncMonth('journal_entry__entry_date')).values('month', 'account__account_type').annotate(
                total=Coalesce(Sum('amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
            ).order_by('month')

            income_expenses_map = {}
            for record in monthly_data:
                month_key = record['month'].strftime('%Y-%m')
                if month_key not in income_expenses_map:
                    income_expenses_map[month_key] = {'income': 0.0, 'expenses': 0.0}
                if record['account__account_type'] == AccountType.INCOME:
                    income_expenses_map[month_key]['income'] += float(record['total'])
                elif record['account__account_type'] == AccountType.EXPENSE:
                    income_expenses_map[month_key]['expenses'] += float(record['total'])

            income_expenses = [{'month': k, 'income': v['income'], 'expenses': v['expenses']} for k, v in sorted(income_expenses_map.items())]

            # Expense category breakdown
            expense_accounts = Account.objects.filter(
                account_type=AccountType.EXPENSE, is_active=True
            ).order_by('-current_balance')[:10]

            expense_categories = [{
                'name': acc.name,
                'amount': float(acc.current_balance or 0),
            } for acc in expense_accounts]

            return Response({
                'total_revenue': float(total_revenue),
                'total_expenses': float(total_expenses),
                'net_profit': net_profit,
                'gross_margin': round(gross_margin, 1),
                'current_ratio': round(current_ratio, 2),
                'income_expenses': income_expenses,
                'expense_categories': expense_categories,
            })
        except Exception as e:
            logger.exception('FinancialAnalyticsView.get failed')
            return Response({'error': 'حدث خطأ في الخادم'}, status=500)


@method_decorator(cache_page(300), name='get')
class HRAnalyticsView(views.APIView):
    """GET /api/reports/hr-analytics/ - Attendance, employee distribution."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        try:
            from hr.models import Employee, Attendance, Department

            # Attendance by department - single annotated query
            today = timezone.now().date()
            dept_stats = Department.objects.filter(is_active=True).annotate(
                emp_count=Count('employees', filter=Q(employees__status='active')),
                present_days=Count(
                    'employees__attendance_records',
                    filter=Q(
                        employees__attendance_records__date__year=today.year,
                        employees__attendance_records__date__month=today.month,
                        employees__attendance_records__status='present'
                    )
                ),
                today_present=Count(
                    'employees__attendance_records',
                    filter=Q(
                        employees__attendance_records__date=today,
                        employees__attendance_records__status='present'
                    )
                )
            ).values('id', 'name', 'emp_count', 'present_days', 'today_present')

            attendance_by_dept = []
            for dept in dept_stats:
                if dept['emp_count'] == 0:
                    continue
                rate = min(round((dept['today_present'] / dept['emp_count']) * 100, 1), 100.0) if dept['emp_count'] > 0 else 0.0
                attendance_by_dept.append({
                    'department': dept['name'],
                    'rate': rate,
                    'employee_count': dept['emp_count'],
                })

            # Employee distribution
            emp_dist = Employee.objects.filter(is_active=True).values(
                'department__name'
            ).annotate(count=Count('id')).order_by('-count')

            employee_distribution = [
                {'name': str(e['department__name'] or 'غير محدد'), 'value': e['count']}
                for e in emp_dist
            ]

            total_employees = Employee.objects.filter(is_active=True).count()

            return Response({
                'attendance_by_dept': attendance_by_dept,
                'employee_distribution': employee_distribution,
                'total_employees': total_employees,
            })
        except Exception as e:
            logger.exception('HRAnalyticsView.get failed')
            return Response({'error': 'حدث خطأ في الخادم'}, status=500)
