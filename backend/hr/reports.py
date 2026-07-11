"""
HR Reports & Analytics Views.
Provides comprehensive workforce, turnover, cost, leave, attendance,
and performance reporting with CSV/JSON export support.
"""

import csv
import io
from datetime import date, timedelta
from core.decorators import PermissionRequiredMixin

from django.db.models import (
    Sum, Count, Avg, F, Q, Value, DecimalField,
    IntegerField, Case, When, ExpressionWrapper,
)
from django.db.models.functions import Coalesce, ExtractMonth, ExtractYear, ExtractQuarter
from django.http import HttpResponse
from rest_framework import views, status
from rest_framework.response import Response

from .models import (
    Department, Employee, Attendance, LeaveRequest,
    LeaveBalance, PerformanceReview, EmploymentHistory, Payslip,
)


def _parse_date(params, key):
    """Parse a YYYY-MM-DD date from query params. Returns date or None."""
    val = params.get(key)
    if not val:
        return None
    try:
        return date.fromisoformat(val)
    except (ValueError, TypeError):
        return None


def _parse_int(params, key, default=None):
    """Parse an integer from query params."""
    val = params.get(key)
    if not val:
        return default
    try:
        return int(val)
    except (ValueError, TypeError):
        return default


# =============================================
# 1. Workforce Report
# =============================================

class WorkforceReportView(PermissionRequiredMixin, views.APIView):
    """
    GET /hr/reports/workforce/
    Comprehensive workforce report:
    - Total employees by status (active, on_leave, suspended, terminated)
    - Department, gender, and nationality distribution
    - Average tenure and salary
    - New hires and terminations within a period
    Supports CSV export via ?format=csv
    """
    permission_module = 'hr'
    permission_action = 'view'


    def get(self, request):
        params = request.query_params
        date_from = _parse_date(params, 'date_from')
        date_to = _parse_date(params, 'date_to')
        export_format = params.get('format', 'json')

        # --- Base counts ---
        all_active = Employee.objects.filter(is_active=True)

        total = all_active.count()
        active = all_active.filter(status='active').count()
        on_leave = all_active.filter(status='on_leave').count()
        suspended = all_active.filter(status='suspended').count()
        terminated = Employee.objects.filter(status='terminated').count()
        inactive_employees = total - active

        # --- Count by department ---
        dept_counts = (
            all_active
            .values('department__id', 'department__name')
            .annotate(count=Count('id'))
            .order_by('-count')
        )
        department_distribution = [
            {
                'name': item['department__name'] or 'No Department',
                'count': item['count'],
                'employees': item['count'],
            }
            for item in dept_counts
        ]

        # --- Count by gender ---
        gender_counts = (
            all_active
            .values('gender')
            .annotate(count=Count('id'))
        )
        gender_map = dict(Employee.GENDER_CHOICES)
        by_gender = [
            {'gender': gender_map.get(g, g or 'Unknown'), 'count': item['count']}
            for item in gender_counts
        ]

        # --- Count by nationality (using national_id as proxy) ---
        saudi_count = all_active.filter(
            national_id__regex=r'^1'
        ).count()
        non_saudi_count = all_active.filter(
            national_id__regex=r'^2'
        ).count()
        unknown_nationality = total - saudi_count - non_saudi_count
        by_nationality = [
            {'nationality': 'Saudi', 'count': saudi_count},
            {'nationality': 'Non-Saudi', 'count': non_saudi_count},
            {'nationality': 'Unknown', 'count': max(unknown_nationality, 0)},
        ]

        # --- Average tenure (days from hire_date to today) ---
        today = date.today()
        tenure_result = all_active.filter(hire_date__isnull=False).aggregate(
            avg_days=Avg(
                ExpressionWrapper(
                    Value(today) - F('hire_date'),
                    output_field=IntegerField()
                )
            )
        )
        avg_tenure_days = tenure_result['avg_days']
        avg_tenure_years = round((avg_tenure_days or 0) / 365.25, 1) if avg_tenure_days else 0

        # --- Average salary ---
        salary_result = all_active.aggregate(
            avg_salary=Coalesce(Avg('salary'), Value(0), output_field=DecimalField(max_digits=12, decimal_places=2)),
            avg_total_salary=Coalesce(
                Avg(F('salary') + F('housing_allowance') + F('transport_allowance')),
                Value(0),
                output_field=DecimalField(max_digits=12, decimal_places=2),
            ),
        )

        # --- New hires in period ---
        new_hires_qs = EmploymentHistory.objects.filter(action_type='hire')
        if date_from:
            new_hires_qs = new_hires_qs.filter(effective_date__gte=date_from)
        if date_to:
            new_hires_qs = new_hires_qs.filter(effective_date__lte=date_to)
        new_hires = new_hires_qs.count()

        # --- Terminations in period ---
        terminations_qs = EmploymentHistory.objects.filter(action_type='termination')
        if date_from:
            terminations_qs = terminations_qs.filter(effective_date__gte=date_from)
        if date_to:
            terminations_qs = terminations_qs.filter(effective_date__lte=date_to)
        terminations = terminations_qs.count()

        report_data = {
            'total_employees': total,
            'headcount': total,
            'active_employees': active,
            'inactive_employees': inactive_employees,
            'on_leave': on_leave,
            'suspended': suspended,
            'terminated': terminated,
            'new_hires': new_hires,
            'terminations': terminations,
            'department_distribution': department_distribution,
            'by_gender': by_gender,
            'by_nationality': by_nationality,
            'avg_tenure': {
                'days': int(avg_tenure_days) if avg_tenure_days else 0,
                'years': avg_tenure_years,
            },
            'avg_salary': {
                'base_salary': float(salary_result['avg_salary']),
                'total_compensation': float(salary_result['avg_total_salary']),
            },
            'period': {
                'from': str(date_from) if date_from else None,
                'to': str(date_to) if date_to else None,
            },
        }

        # --- CSV Export ---
        if export_format == 'csv':
            return self._export_csv(report_data)

        return Response(report_data)

    def _export_csv(self, data):
        """Export report data as CSV download."""
        output = io.StringIO()
        writer = csv.writer(output, quoting=csv.QUOTE_ALL)

        # Header
        writer.writerow(['Workforce Report'])

        # Summary section
        writer.writerow([])
        writer.writerow(['Metric', 'Value'])
        writer.writerow(['Total Employees', data['total_employees']])
        writer.writerow(['Active Employees', data['active_employees']])
        writer.writerow(['On Leave', data['on_leave']])
        writer.writerow(['Suspended', data['suspended']])
        writer.writerow(['Terminated', data['terminated']])
        writer.writerow(['New Hires', data['new_hires']])
        writer.writerow(['Terminations', data['terminations']])

        # By department
        writer.writerow([])
        writer.writerow(['Department Distribution'])
        writer.writerow(['Department', 'Count'])
        for row in data['department_distribution']:
            writer.writerow([row['name'], row['count']])

        # By gender
        writer.writerow([])
        writer.writerow(['Gender Distribution'])
        writer.writerow(['Gender', 'Count'])
        for row in data['by_gender']:
            writer.writerow([row['gender'], row['count']])

        # By nationality
        writer.writerow([])
        writer.writerow(['Nationality Distribution'])
        writer.writerow(['Nationality', 'Count'])
        for row in data['by_nationality']:
            writer.writerow([row['nationality'], row['count']])

        # Tenure & salary
        writer.writerow([])
        writer.writerow(['Avg Tenure (years)', data['avg_tenure']['years']])
        writer.writerow(['Avg Base Salary', data['avg_salary']['base_salary']])
        writer.writerow(['Avg Total Compensation', data['avg_salary']['total_compensation']])

        # Response
        output.seek(0)
        response = HttpResponse(output.getvalue(), content_type='text/csv; charset=utf-8-sig')
        response['Content-Disposition'] = 'attachment; filename="workforce_report.csv"'
        return response


# =============================================
# 2. Turnover Report
# =============================================

class TurnoverReportView(PermissionRequiredMixin, views.APIView):
    """
    permission_module = 'hr'
    permission_action = 'view'
    GET /hr/reports/turnover/
    Employee turnover rate report:
    - Monthly/quarterly/annual turnover rates
    - Voluntary vs involuntary turnover
    - Turnover by department
    """


    def get(self, request):
        params = request.query_params
        date_from = _parse_date(params, 'date_from')
        date_to = _parse_date(params, 'date_to')

        # Default to last 12 months if not specified
        today = date.today()
        if not date_from:
            date_from = today - timedelta(days=365)
        if not date_to:
            date_to = today

        terminations_qs = EmploymentHistory.objects.filter(
            action_type='termination',
            effective_date__gte=date_from,
            effective_date__lte=date_to,
        ).select_related('employee__department')

        total_terminations = terminations_qs.count()

        # Total hires in the same period
        hires_qs = EmploymentHistory.objects.filter(
            action_type='hire',
            effective_date__gte=date_from,
            effective_date__lte=date_to,
        )
        total_hires = hires_qs.count()

        # Average employee count during the period (simplified: use current active + terminated)
        avg_headcount = Employee.objects.filter(is_active=True).count()
        if avg_headcount == 0:
            avg_headcount = 1

        # Overall turnover rate (annualized)
        days_in_period = (date_to - date_from).days
        months_in_period = max(days_in_period / 30.44, 1)
        annualized_turnover = round((total_terminations / avg_headcount) * 100, 2)

        # Voluntary vs Involuntary
        # reason field contains 'استقالة' for voluntary (resignation)
        voluntary = terminations_qs.filter(reason__icontains='استقالة').count()
        involuntary = total_terminations - voluntary

        # Turnover by department
        dept_turnover = (
            terminations_qs
            .values('department__id', 'department__name')
            .annotate(count=Count('id'))
            .order_by('-count')
        )
        by_department = [
            {
                'name': item['department__name'] or 'No Department',
                'count': item['count'],
                'turnover_rate': round((item['count'] / avg_headcount) * 100, 2),
            }
            for item in dept_turnover
        ]

        # Monthly turnover breakdown — include hires per month
        monthly_term_qs = (
            terminations_qs
            .annotate(month=ExtractMonth('effective_date'), year=ExtractYear('effective_date'))
            .values('year', 'month')
            .annotate(terminations=Count('id'))
            .order_by('year', 'month')
        )
        monthly_hire_qs = (
            hires_qs
            .annotate(month=ExtractMonth('effective_date'), year=ExtractYear('effective_date'))
            .values('year', 'month')
            .annotate(hires=Count('id'))
            .order_by('year', 'month')
        )
        # Build a lookup for hires by (year, month)
        hire_lookup = {(item['year'], item['month']): item['hires'] for item in monthly_hire_qs}

        import calendar
        monthly_data = [
            {
                'year': item['year'],
                'month': item['month'],
                'period': f"{calendar.month_abbr[item['month']]} {item['year']}",
                'hires': hire_lookup.get((item['year'], item['month']), 0),
                'terminations': item['terminations'],
                'rate': round((item['terminations'] / avg_headcount) * 100, 2) if avg_headcount else 0,
            }
            for item in monthly_term_qs
        ]

        # Quarterly turnover breakdown
        quarter_names = {1: 'Q1', 2: 'Q2', 3: 'Q3', 4: 'Q4'}
        quarterly_qs = (
            terminations_qs
            .annotate(quarter=ExtractQuarter('effective_date'), year=ExtractYear('effective_date'))
            .values('year', 'quarter')
            .annotate(count=Count('id'))
            .order_by('year', 'quarter')
        )
        quarterly_data = [
            {
                'year': item['year'],
                'quarter': item['quarter'],
                'quarter_name': quarter_names.get(item['quarter'], f'Q{item["quarter"]}'),
                'terminations': item['count'],
            }
            for item in quarterly_qs
        ]

        report_data = {
            'turnover_rate': annualized_turnover,
            'total_terminations': total_terminations,
            'total_hires': total_hires,
            'resignations': voluntary,
            'voluntary': voluntary,
            'involuntary': involuntary,
            'avg_headcount': avg_headcount,
            'by_department': by_department,
            'monthly_data': monthly_data,
            'quarterly_data': quarterly_data,
            'period': {
                'from': str(date_from),
                'to': str(date_to),
                'months': round(months_in_period, 1),
            },
        }

        export_format = params.get('format', 'json')
        if export_format == 'csv':
            return self._export_csv(report_data)

        return Response(report_data)

    def _export_csv(self, data):
        """Export turnover report as CSV."""
        output = io.StringIO()
        writer = csv.writer(output, quoting=csv.QUOTE_ALL)

        writer.writerow(['Turnover Report'])

        writer.writerow([])
        writer.writerow(['Metric', 'Value'])
        writer.writerow(['Total Terminations', data['total_terminations']])
        writer.writerow(['Total Hires', data['total_hires']])
        writer.writerow(['Annualized Turnover Rate', f"{data['turnover_rate']}%"])
        writer.writerow(['Avg Headcount', data['avg_headcount']])

        writer.writerow([])
        writer.writerow(['Type', 'Count'])
        writer.writerow(['Voluntary (Resignations)', data['voluntary']])
        writer.writerow(['Involuntary', data['involuntary']])

        writer.writerow([])
        writer.writerow(['Turnover by Department'])
        writer.writerow(['Department', 'Terminations', 'Turnover Rate %'])
        for row in data['by_department']:
            writer.writerow([row['name'], row['count'], row['turnover_rate']])

        writer.writerow([])
        writer.writerow(['Monthly Turnover'])
        writer.writerow(['Year', 'Month', 'Terminations'])
        for row in data['monthly_data']:
            writer.writerow([row['year'], row['month'], row['terminations']])

        output.seek(0)
        response = HttpResponse(output.getvalue(), content_type='text/csv; charset=utf-8-sig')
        response['Content-Disposition'] = 'attachment; filename="turnover_report.csv"'
        return response


# =============================================
# 3. Employee Cost Report
# =============================================

class EmployeeCostReportView(PermissionRequiredMixin, views.APIView):
    """
    permission_module = 'hr'
    permission_action = 'view'
    GET /hr/reports/employee-cost/
    Employee cost report:
    - Total cost per employee (salary + allowances + insurance + deductions)
    - Distribution by department
    """


    def get(self, request):
        params = request.query_params
        date_from = _parse_date(params, 'date_from')
        date_to = _parse_date(params, 'date_to')

        # --- Individual employee costs from Payslip data ---
        payslip_qs = Payslip.objects.all()
        if date_from:
            payslip_qs = payslip_qs.filter(year__gte=date_from.year)
            if date_from.year == date_to.year if date_to else True:
                payslip_qs = payslip_qs.filter(month__gte=date_from.month)
        if date_to:
            payslip_qs = payslip_qs.filter(year__lte=date_to.year)
            if date_from and date_from.year == date_to.year:
                payslip_qs = payslip_qs.filter(month__lte=date_to.month)

        employee_costs = (
            payslip_qs
            .values('employee__id', 'employee__first_name', 'employee__last_name',
                    'employee__employee_number', 'employee__department__name')
            .annotate(
                total_basic=Coalesce(Sum('basic_salary'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)),
                total_housing=Coalesce(Sum('housing_allowance'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)),
                total_transport=Coalesce(Sum('transport_allowance'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)),
                total_overtime=Coalesce(Sum('overtime_pay'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)),
                total_bonuses=Coalesce(Sum('bonuses'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)),
                total_insurance=Coalesce(Sum('insurance_deduction'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)),
                total_deductions=Coalesce(
                    Sum('deductions') + Sum('tax_deduction') + Sum('loan_deduction')
                    + Sum('advance_deduction') + Sum('other_deduction'),
                    Value(0),
                    output_field=DecimalField(max_digits=14, decimal_places=2),
                ),
                months_count=Count('id'),
            )
            .order_by('-total_basic')
        )

        per_employee = []
        for item in employee_costs:
            total_cost = (
                item['total_basic'] + item['total_housing'] + item['total_transport']
                + item['total_overtime'] + item['total_bonuses']
            )
            per_employee.append({
                'employee_number': item['employee__employee_number'],
                'employee_name': f"{item['employee__first_name']} {item['employee__last_name']}",
                'department': item['employee__department__name'] or 'No Department',
                'basic_salary': float(item['total_basic']),
                'housing_allowance': float(item['total_housing']),
                'transport_allowance': float(item['total_transport']),
                'overtime_pay': float(item['total_overtime']),
                'bonuses': float(item['total_bonuses']),
                'insurance_deduction': float(item['total_insurance']),
                'total_deductions': float(item['total_deductions']),
                'total_cost': float(total_cost),
                'months_count': item['months_count'],
            })

        # --- Department-wise cost breakdown ---
        dept_costs = (
            payslip_qs
            .values('employee__department__name')
            .annotate(
                employees_count=Count('employee__id', distinct=True),
                total_salary=Coalesce(
                    Sum('basic_salary') + Sum('housing_allowance') + Sum('transport_allowance')
                    + Sum('overtime_pay') + Sum('bonuses'),
                    Value(0),
                    output_field=DecimalField(max_digits=14, decimal_places=2),
                ),
                total_deductions=Coalesce(
                    Sum('deductions') + Sum('insurance_deduction') + Sum('tax_deduction')
                    + Sum('loan_deduction') + Sum('advance_deduction') + Sum('other_deduction'),
                    Value(0),
                    output_field=DecimalField(max_digits=14, decimal_places=2),
                ),
            )
            .order_by('-total_salary')
        )

        by_department = [
            {
                'name': item['employee__department__name'] or 'No Department',
                'count': item['employees_count'],
                'total_cost': float(item['total_salary']),
                'cost': float(item['total_salary']),
                'total_deductions': float(item['total_deductions']),
                'net_cost': float(item['total_salary'] - item['total_deductions']),
            }
            for item in dept_costs
        ]

        # --- Grand totals ---
        grand_totals = payslip_qs.aggregate(
            total_salary=Coalesce(
                Sum('basic_salary') + Sum('housing_allowance') + Sum('transport_allowance')
                + Sum('overtime_pay') + Sum('bonuses'),
                Value(0),
                output_field=DecimalField(max_digits=14, decimal_places=2),
            ),
            total_allowances=Coalesce(
                Sum('housing_allowance') + Sum('transport_allowance'),
                Value(0),
                output_field=DecimalField(max_digits=14, decimal_places=2),
            ),
            total_deductions=Coalesce(
                Sum('deductions') + Sum('insurance_deduction') + Sum('tax_deduction')
                + Sum('loan_deduction') + Sum('advance_deduction') + Sum('other_deduction'),
                Value(0),
                output_field=DecimalField(max_digits=14, decimal_places=2),
            ),
            total_basic=Coalesce(Sum('basic_salary'), Value(0), output_field=DecimalField(max_digits=14, decimal_places=2)),
            total_employees=Count('employee__id', distinct=True),
        )

        total_cost_value = float(grand_totals['total_salary'])
        total_emp_count = grand_totals['total_employees']
        average_salary = round(total_cost_value / total_emp_count, 2) if total_emp_count > 0 else 0

        report_data = {
            'total_salary': total_cost_value,
            'total_cost': total_cost_value,
            'average_salary': average_salary,
            'total_allowances': float(grand_totals['total_allowances']),
            'total_deductions': float(grand_totals['total_deductions']),
            'net_cost': total_cost_value - float(grand_totals['total_deductions']),
            'total_employees': total_emp_count,
            'employees': per_employee,
            'by_department': by_department,
            'period': {
                'from': str(date_from) if date_from else None,
                'to': str(date_to) if date_to else None,
            },
        }

        export_format = params.get('format', 'json')
        if export_format == 'csv':
            return self._export_csv(report_data)

        return Response(report_data)

    def _export_csv(self, data):
        """Export employee cost report as CSV."""
        output = io.StringIO()
        writer = csv.writer(output, quoting=csv.QUOTE_ALL)

        writer.writerow(['Employee Cost Report'])

        writer.writerow([])
        writer.writerow(['Metric', 'Value'])
        writer.writerow(['Total Cost', data['total_cost']])
        writer.writerow(['Total Allowances', data['total_allowances']])
        writer.writerow(['Total Deductions', data['total_deductions']])
        writer.writerow(['Net Cost', data['net_cost']])
        writer.writerow(['Total Employees', data['total_employees']])

        writer.writerow([])
        writer.writerow(['Employee Costs'])
        fields = ['employee_number', 'employee_name', 'department', 'basic_salary', 'housing_allowance',
                   'transport_allowance', 'overtime_pay', 'bonuses', 'insurance_deduction', 'total_deductions',
                   'total_cost', 'months_count']
        writer.writerow(fields)
        for emp in data['employees']:
            writer.writerow([emp[f] for f in fields])

        writer.writerow([])
        writer.writerow(['Cost by Department'])
        writer.writerow(['Department', 'Employees', 'Total Cost', 'Total Deductions', 'Net Cost'])
        for dept in data['by_department']:
            writer.writerow([
                dept['name'], dept['count'], dept['total_cost'],
                dept['total_deductions'], dept['net_cost'],
            ])

        output.seek(0)
        response = HttpResponse(output.getvalue(), content_type='text/csv; charset=utf-8-sig')
        response['Content-Disposition'] = 'attachment; filename="employee_cost_report.csv"'
        return response


# =============================================
# 4. Leave Report
# =============================================

class LeaveReportView(PermissionRequiredMixin, views.APIView):
    """
    permission_module = 'hr'
    permission_action = 'view'
    GET /hr/reports/leaves/
    Leave report:
    - Leave balance summary for all employees
    - Most used leave types
    - Leave pattern analysis (departments with highest absence)
    """


    def get(self, request):
        params = request.query_params
        date_from = _parse_date(params, 'date_from')
        date_to = _parse_date(params, 'date_to')
        year = _parse_int(params, 'year', default=date.today().year)

        # --- Overall leave counts ---
        total_leaves = LeaveRequest.objects.count()
        pending_leaves = LeaveRequest.objects.filter(approval_status='pending').count()
        approved_leaves = LeaveRequest.objects.filter(approval_status='approved').count()
        rejected_leaves = LeaveRequest.objects.filter(approval_status='rejected').count()

        # --- Leave balance summary ---
        balance_qs = LeaveBalance.objects.filter(year=year).select_related('employee')

        balance_summary = (
            balance_qs
            .values('employee__id', 'employee__first_name', 'employee__last_name',
                    'employee__employee_number', 'leave_type')
            .annotate(
                total=Coalesce(Sum('total_days'), 0),
                used=Coalesce(Sum('used_days'), 0),
                remaining=Coalesce(Sum('remaining_days'), 0),
            )
            .order_by('employee__first_name', 'leave_type')
        )

        leave_type_map = dict(LeaveRequest.LEAVE_TYPE_CHOICES)
        employee_balances = []
        for item in balance_summary:
            employee_balances.append({
                'employee_number': item['employee__employee_number'],
                'employee_name': f"{item['employee__first_name']} {item['employee__last_name']}",
                'leave_type': leave_type_map.get(item['leave_type'], item['leave_type']),
                'total_days': item['total'],
                'used_days': item['used'],
                'remaining_days': item['remaining'],
            })

        # --- Most used leave types (approved leaves) ---
        leave_type_usage = (
            LeaveRequest.objects
            .filter(approval_status='approved')
            .values('leave_type')
            .annotate(
                total_days=Coalesce(Sum('days'), 0),
                request_count=Count('id'),
            )
            .order_by('-total_days')
        )
        leave_types = [
            {
                'type': leave_type_map.get(item['leave_type'], item['leave_type']),
                'leave_type': leave_type_map.get(item['leave_type'], item['leave_type']),
                'count': item['request_count'],
                'days': item['total_days'],
            }
            for item in leave_type_usage
        ]

        # --- Leave pattern analysis: departments with most absence ---
        absence_qs = LeaveRequest.objects.filter(approval_status='approved')
        if date_from:
            absence_qs = absence_qs.filter(start_date__gte=date_from)
        if date_to:
            absence_qs = absence_qs.filter(end_date__lte=date_to)

        dept_absence = (
            absence_qs
            .values('employee__department__id', 'employee__department__name')
            .annotate(
                total_leave_days=Coalesce(Sum('days'), 0),
                leave_requests_count=Count('id'),
                affected_employees=Count('employee__id', distinct=True),
            )
            .order_by('-total_leave_days')
        )
        dept_patterns = [
            {
                'name': item['employee__department__name'] or 'No Department',
                'department': item['employee__department__name'] or 'No Department',
                'total_leave_days': item['total_leave_days'],
                'leave_requests_count': item['leave_requests_count'],
                'affected_employees': item['affected_employees'],
            }
            for item in dept_absence
        ]

        # --- Monthly leave trend ---
        monthly_leaves = (
            absence_qs
            .annotate(month=ExtractMonth('start_date'))
            .values('month')
            .annotate(total_days=Coalesce(Sum('days'), 0), count=Count('id'))
            .order_by('month')
        )
        import calendar
        monthly_trend = [
            {
                'month': item['month'],
                'label': calendar.month_abbr[item['month']],
                'total_days': item['total_days'],
                'count': item['count'],
            }
            for item in monthly_leaves
        ]

        report_data = {
            'total_leaves': total_leaves,
            'pending_leaves': pending_leaves,
            'approved_leaves': approved_leaves,
            'rejected_leaves': rejected_leaves,
            'employee_balances': employee_balances,
            'leave_types': leave_types,
            'by_type': leave_types,
            'by_department': dept_patterns,
            'monthly_trend': monthly_trend,
            'period': {
                'year': year,
                'from': str(date_from) if date_from else None,
                'to': str(date_to) if date_to else None,
            },
        }

        export_format = params.get('format', 'json')
        if export_format == 'csv':
            return self._export_csv(report_data)

        return Response(report_data)

    def _export_csv(self, data):
        """Export leave report as CSV."""
        output = io.StringIO()
        writer = csv.writer(output, quoting=csv.QUOTE_ALL)

        writer.writerow(['Leave Report'])

        writer.writerow([])
        writer.writerow(['Leave Balances'])
        fields = ['employee_number', 'employee_name', 'leave_type', 'total_days',
                  'used_days', 'remaining_days']
        writer.writerow(fields)
        for row in data['employee_balances']:
            writer.writerow([row[f] for f in fields])

        writer.writerow([])
        writer.writerow(['Most Used Leave Types'])
        writer.writerow(['Leave Type', 'Total Days', 'Request Count'])
        for row in data['leave_types']:
            writer.writerow([row['type'], row['days'], row['count']])

        writer.writerow([])
        writer.writerow(['Leave Patterns by Department'])
        writer.writerow(['Department', 'Total Leave Days', 'Requests', 'Affected Employees'])
        for row in data['by_department']:
            writer.writerow([
                row['name'], row['total_leave_days'],
                row['leave_requests_count'], row['affected_employees'],
            ])

        output.seek(0)
        response = HttpResponse(output.getvalue(), content_type='text/csv; charset=utf-8-sig')
        response['Content-Disposition'] = 'attachment; filename="leave_report.csv"'
        return response


# =============================================
# 5. Attendance Report
# =============================================

class AttendanceReportView(PermissionRequiredMixin, views.APIView):
    """
    permission_module = 'hr'
    permission_action = 'view'
    GET /hr/reports/attendance/
    Attendance report:
    - Daily/weekly/monthly attendance summary
    - Late arrival counts
    - Most absent employees
    """


    def get(self, request):
        params = request.query_params
        date_from = _parse_date(params, 'date_from')
        date_to = _parse_date(params, 'date_to')

        today = date.today()
        if not date_from:
            date_from = today - timedelta(days=30)
        if not date_to:
            date_to = today

        attendance_qs = Attendance.objects.filter(
            date__gte=date_from,
            date__lte=date_to,
        ).select_related('employee__department')

        total_records = attendance_qs.count()
        days_in_period = (date_to - date_from).days + 1

        # --- Daily attendance summary ---
        daily_summary = (
            attendance_qs
            .values('date')
            .annotate(
                present=Count('id', filter=Q(status='present')),
                absent=Count('id', filter=Q(status='absent')),
                late=Count('id', filter=Q(status='late')),
                half_day=Count('id', filter=Q(status='half_day')),
                holiday=Count('id', filter=Q(status='holiday')),
            )
            .order_by('date')
        )
        daily_data = [
            {
                'date': str(item['date']),
                'present': item['present'],
                'absent': item['absent'],
                'late': item['late'],
                'half_day': item['half_day'],
                'holiday': item['holiday'],
            }
            for item in daily_summary
        ]

        # --- Weekly summary (ISO week) ---
        from django.db.models.functions import ExtractWeek, ExtractIsoWeekYear
        weekly_summary = (
            attendance_qs
            .annotate(
                week=ExtractIsoWeek('date'),
                iso_year=ExtractIsoWeekYear('date'),
            )
            .values('iso_year', 'week')
            .annotate(
                present=Count('id', filter=Q(status='present')),
                absent=Count('id', filter=Q(status='absent')),
                late=Count('id', filter=Q(status='late')),
                total=Count('id'),
            )
            .order_by('iso_year', 'week')
        )
        weekly_data = [
            {
                'year': item['iso_year'],
                'week': item['week'],
                'label': f"W{item['week']} {item['iso_year']}",
                'present': item['present'],
                'count': item['present'],
                'absent': item['absent'],
                'late': item['late'],
                'total': item['total'],
            }
            for item in weekly_summary
        ]

        # --- Monthly summary ---
        monthly_summary = (
            attendance_qs
            .annotate(month=ExtractMonth('date'), year=ExtractYear('date'))
            .values('year', 'month')
            .annotate(
                present=Count('id', filter=Q(status='present')),
                absent=Count('id', filter=Q(status='absent')),
                late=Count('id', filter=Q(status='late')),
                half_day=Count('id', filter=Q(status='half_day')),
                total=Count('id'),
            )
            .order_by('year', 'month')
        )
        monthly_data = [
            {
                'year': item['year'],
                'month': item['month'],
                'present': item['present'],
                'absent': item['absent'],
                'late': item['late'],
                'half_day': item['half_day'],
                'total_records': item['total'],
            }
            for item in monthly_summary
        ]

        # --- Late arrivals ---
        total_late = attendance_qs.filter(status='late').count()
        total_absent = attendance_qs.filter(status='absent').count()

        # Late by department
        late_by_dept = (
            attendance_qs
            .filter(status='late')
            .values('employee__department__name')
            .annotate(count=Count('id'))
            .order_by('-count')
        )
        late_by_department = [
            {'name': item['employee__department__name'] or 'No Department', 'count': item['count']}
            for item in late_by_dept
        ]

        # --- Most absent employees ---
        most_absent = (
            attendance_qs
            .filter(status='absent')
            .values('employee__id', 'employee__first_name', 'employee__last_name',
                    'employee__employee_number', 'employee__department__name')
            .annotate(absent_days=Count('id'))
            .order_by('-absent_days')[:20]
        )
        absent_employees = [
            {
                'employee_number': item['employee__employee_number'],
                'employee_name': f"{item['employee__first_name']} {item['employee__last_name']}",
                'department': item['employee__department__name'] or 'No Department',
                'absent_days': item['absent_days'],
            }
            for item in most_absent
        ]

        # --- Overall attendance rate ---
        total_present = attendance_qs.filter(status='present').count()
        attendance_rate = round((total_present / total_records * 100), 2) if total_records > 0 else 0

        # Average daily attendance (average present count per day)
        avg_daily = round(total_present / days_in_period, 1) if days_in_period > 0 else 0

        report_data = {
            'attendance_rate': attendance_rate,
            'avg_daily': avg_daily,
            'late_count': total_late,
            'absence_count': total_absent,
            'total_records': total_records,
            'days_in_period': days_in_period,
            'total_present': total_present,
            'daily_data': daily_data,
            'weekly_data': weekly_data,
            'monthly_data': monthly_data,
            'late_by_department': late_by_department,
            'most_absent_employees': absent_employees,
            'period': {
                'from': str(date_from),
                'to': str(date_to),
            },
        }

        export_format = params.get('format', 'json')
        if export_format == 'csv':
            return self._export_csv(report_data)

        return Response(report_data)

    def _export_csv(self, data):
        """Export attendance report as CSV."""
        output = io.StringIO()
        writer = csv.writer(output, quoting=csv.QUOTE_ALL)

        writer.writerow(['Attendance Report'])

        writer.writerow([])
        writer.writerow(['Metric', 'Value'])
        writer.writerow(['Total Records', data['total_records']])
        writer.writerow(['Days in Period', data['days_in_period']])
        writer.writerow(['Attendance Rate', f"{data['attendance_rate']}%"])
        writer.writerow(['Total Present', data['total_present']])
        writer.writerow(['Total Absent', data['absence_count']])
        writer.writerow(['Total Late', data['late_count']])

        writer.writerow([])
        writer.writerow(['Daily Summary'])
        writer.writerow(['Date', 'Present', 'Absent', 'Late', 'Half Day', 'Holiday'])
        for row in data['daily_data']:
            writer.writerow([
                row['date'], row['present'], row['absent'], row['late'],
                row['half_day'], row['holiday'],
            ])

        writer.writerow([])
        writer.writerow(['Most Absent Employees'])
        writer.writerow(['Employee Number', 'Employee Name', 'Department', 'Absent Days'])
        for row in data['most_absent_employees']:
            writer.writerow([row['employee_number'], row['employee_name'], row['department'], row['absent_days']])

        output.seek(0)
        response = HttpResponse(output.getvalue(), content_type='text/csv; charset=utf-8-sig')
        response['Content-Disposition'] = 'attachment; filename="attendance_report.csv"'
        return response


# =============================================
# 6. Performance Report
# =============================================

class PerformanceReportView(PermissionRequiredMixin, views.APIView):
    """
    permission_module = 'hr'
    permission_action = 'view'
    GET /hr/reports/performance/
    Performance review report:
    - Average ratings by department
    - Performance distribution (1-5 scale)
    - Performance trend over periods
    """


    def get(self, request):
        params = request.query_params
        year = _parse_int(params, 'year', default=date.today().year)

        performance_qs = PerformanceReview.objects.filter(
            year=year,
            status='completed',
            overall_rating__isnull=False,
        ).select_related('employee__department')

        total_reviews = performance_qs.count()
        pending_reviews = PerformanceReview.objects.filter(
            year=year,
            status__in=['draft', 'self_review', 'manager_review'],
        ).count()

        # --- Average ratings by department ---
        dept_ratings = (
            performance_qs
            .values('employee__department__id', 'employee__department__name')
            .annotate(
                avg_overall=Coalesce(Avg('overall_rating'), Value(0), output_field=DecimalField(max_digits=3, decimal_places=1)),
                avg_goals=Coalesce(Avg('goals_rating'), Value(0), output_field=DecimalField(max_digits=3, decimal_places=1)),
                avg_competencies=Coalesce(Avg('competencies_rating'), Value(0), output_field=DecimalField(max_digits=3, decimal_places=1)),
                avg_teamwork=Coalesce(Avg('teamwork_rating'), Value(0), output_field=DecimalField(max_digits=3, decimal_places=1)),
                avg_communication=Coalesce(Avg('communication_rating'), Value(0), output_field=DecimalField(max_digits=3, decimal_places=1)),
                avg_initiative=Coalesce(Avg('initiative_rating'), Value(0), output_field=DecimalField(max_digits=3, decimal_places=1)),
                review_count=Count('id'),
            )
            .order_by('-avg_overall')
        )
        by_department = [
            {
                'name': item['employee__department__name'] or 'No Department',
                'department': item['employee__department__name'] or 'No Department',
                'avg_score': float(item['avg_overall']),
                'avg_overall_rating': float(item['avg_overall']),
                'avg_goals_rating': float(item['avg_goals']),
                'avg_competencies_rating': float(item['avg_competencies']),
                'avg_teamwork_rating': float(item['avg_teamwork']),
                'avg_communication_rating': float(item['avg_communication']),
                'avg_initiative_rating': float(item['avg_initiative']),
                'review_count': item['review_count'],
            }
            for item in dept_ratings
        ]

        # --- Performance distribution (1-5 scale) ---
        rating_labels = {1: 'Poor', 2: 'Fair', 3: 'Good', 4: 'Very Good', 5: 'Excellent'}
        score_distribution = []
        for r in range(1, 6):
            count = performance_qs.filter(overall_rating__gte=r, overall_rating__lt=r + 1).count()
            score_distribution.append({
                'score': r,
                'range': f'{r}-{r}',
                'description': rating_labels.get(r, str(r)),
                'count': count,
                'percentage': round(count / total_reviews * 100, 1) if total_reviews > 0 else 0,
            })

        # --- Trend over periods ---
        trend_qs = (
            PerformanceReview.objects
            .filter(year=year, status='completed', overall_rating__isnull=False)
            .annotate(month=ExtractMonth('start_date'))
            .values('review_period', 'quarter', 'month')
            .annotate(
                avg_rating=Coalesce(Avg('overall_rating'), Value(0), output_field=DecimalField(max_digits=3, decimal_places=1)),
                count=Count('id'),
            )
            .order_by('review_period', 'quarter', 'month')
        )
        period_map = dict(PerformanceReview.REVIEW_PERIOD_CHOICES)
        trend_data = [
            {
                'review_period': period_map.get(item['review_period'], item['review_period']),
                'quarter': item['quarter'],
                'month': item['month'],
                'avg_rating': float(item['avg_rating']),
                'count': item['count'],
            }
            for item in trend_qs
        ]

        # --- Overall averages ---
        overall_avgs = performance_qs.aggregate(
            avg_overall=Coalesce(Avg('overall_rating'), Value(0), output_field=DecimalField(max_digits=3, decimal_places=1)),
            avg_goals=Coalesce(Avg('goals_rating'), Value(0), output_field=DecimalField(max_digits=3, decimal_places=1)),
            avg_competencies=Coalesce(Avg('competencies_rating'), Value(0), output_field=DecimalField(max_digits=3, decimal_places=1)),
            avg_teamwork=Coalesce(Avg('teamwork_rating'), Value(0), output_field=DecimalField(max_digits=3, decimal_places=1)),
            avg_communication=Coalesce(Avg('communication_rating'), Value(0), output_field=DecimalField(max_digits=3, decimal_places=1)),
            avg_initiative=Coalesce(Avg('initiative_rating'), Value(0), output_field=DecimalField(max_digits=3, decimal_places=1)),
        )

        average_score = float(overall_avgs['avg_overall'])

        # --- Top and bottom performers ---
        top_performers = (
            performance_qs
            .values('employee__id', 'employee__first_name', 'employee__last_name',
                    'employee__employee_number', 'employee__department__name')
            .annotate(avg_rating=Avg('overall_rating'))
            .order_by('-avg_rating')[:10]
        )
        bottom_performers = (
            performance_qs
            .values('employee__id', 'employee__first_name', 'employee__last_name',
                    'employee__employee_number', 'employee__department__name')
            .annotate(avg_rating=Avg('overall_rating'))
            .order_by('avg_rating')[:10]
        )

        # High performers: rating >= 4
        high_performers = performance_qs.filter(overall_rating__gte=4.0).count()

        report_data = {
            'average_score': average_score,
            'completed_reviews': total_reviews,
            'pending_reviews': pending_reviews,
            'high_performers': high_performers,
            'year': year,
            'avg_overall_rating': float(overall_avgs['avg_overall']),
            'avg_goals_rating': float(overall_avgs['avg_goals']),
            'avg_competencies_rating': float(overall_avgs['avg_competencies']),
            'avg_teamwork_rating': float(overall_avgs['avg_teamwork']),
            'avg_communication_rating': float(overall_avgs['avg_communication']),
            'avg_initiative_rating': float(overall_avgs['avg_initiative']),
            'by_department': by_department,
            'score_distribution': score_distribution,
            'trend_data': trend_data,
            'top_performers': [
                {
                    'employee_number': item['employee__employee_number'],
                    'employee_name': f"{item['employee__first_name']} {item['employee__last_name']}",
                    'department': item['employee__department__name'] or 'No Department',
                    'avg_rating': float(item['avg_rating']),
                }
                for item in top_performers
            ],
            'bottom_performers': [
                {
                    'employee_number': item['employee__employee_number'],
                    'employee_name': f"{item['employee__first_name']} {item['employee__last_name']}",
                    'department': item['employee__department__name'] or 'No Department',
                    'avg_rating': float(item['avg_rating']),
                }
                for item in bottom_performers
            ],
        }

        export_format = params.get('format', 'json')
        if export_format == 'csv':
            return self._export_csv(report_data)

        return Response(report_data)

    @staticmethod
    def _rating_label(rating):
        """Return label for a rating value."""
        labels = {1: 'Poor', 2: 'Fair', 3: 'Good', 4: 'Very Good', 5: 'Excellent'}
        return labels.get(rating, str(rating))

    def _export_csv(self, data):
        """Export performance report as CSV."""
        output = io.StringIO()
        writer = csv.writer(output, quoting=csv.QUOTE_ALL)

        writer.writerow(['Performance Review Report'])

        writer.writerow([])
        writer.writerow(['Metric', 'Value'])
        writer.writerow(['Total Reviews', data['completed_reviews']])
        writer.writerow(['Pending Reviews', data['pending_reviews']])
        writer.writerow(['Average Score', data['average_score']])
        writer.writerow(['High Performers', data['high_performers']])

        writer.writerow([])
        writer.writerow(['Score Distribution'])
        writer.writerow(['Score', 'Description', 'Count', 'Percentage %'])
        for row in data['score_distribution']:
            writer.writerow([row['score'], row['description'], row['count'], row['percentage']])

        writer.writerow([])
        writer.writerow(['Averages by Department'])
        writer.writerow(['Department', 'Avg Score', 'Reviews'])
        for row in data['by_department']:
            writer.writerow([row['name'], row['avg_score'], row['review_count']])

        output.seek(0)
        response = HttpResponse(output.getvalue(), content_type='text/csv; charset=utf-8-sig')
        response['Content-Disposition'] = 'attachment; filename="performance_report.csv"'
        return response