"""
Organizational Chart Views.
Provides a complete organizational hierarchy tree and organizational statistics.

- OrgChartView: GET /hr/org-chart/ — Full nested department/employee tree
- OrgStatisticsView: GET /hr/org-chart/stats/ — Structural metrics
"""

from rest_framework import views
from core.decorators import PermissionRequiredMixin
from rest_framework.response import Response

from django.db.models import Count, Q, Avg, Max, Prefetch

from .models import Department, Employee


# =============================================
# Recursive tree builder
# =============================================

def _build_org_node(department, include_employees=True):
    """
    Recursively build an organizational chart node for a department.

    Each node contains:
      - Department metadata (id, name, name_en, manager info)
      - Child sub-departments (recursively built)
      - Employee list with name, position, photo placeholder, phone, email
      - Counts: total employees, sub-departments
    """
    # Manager info
    manager_data = None
    manager_name = None
    if department.manager:
        mgr = department.manager
        manager_name = mgr.full_name
        manager_data = {
            'id': mgr.id,
            'name': mgr.full_name,
            'employee_number': mgr.employee_number,
            'position': mgr.position or '',
            'phone': mgr.phone or '',
            'email': mgr.email or '',
            'photo': None,  # No photo field on Employee; placeholder for future use
        }

    # Employees in this department (active, excluding the manager if they're listed separately)
    emps_qs = department.employees.all()
    employees_data = []
    if include_employees:
        for emp in emps_qs:
            employees_data.append({
                'id': emp.id,
                'full_name': emp.full_name,
                'employee_number': emp.employee_number,
                'position': emp.position or '',
                'phone': emp.phone or '',
                'email': emp.email or '',
                'photo': None,  # Placeholder for future photo field
            })

    # Direct children departments (active only - relies on Prefetch filter)
    children_qs = department.children.all()
    children_data = []
    for child in children_qs:
        children_data.append(
            _build_org_node(child, include_employees=include_employees)
        )

    # Counts
    direct_emp_count = emps_qs.count()
    # Recursive total employees including all nested sub-departments
    all_descendant_ids = _get_all_descendant_dept_ids(department)
    total_emp_including_subs = Employee.objects.filter(
        is_active=True,
        department_id__in=[department.id] + all_descendant_ids,
    ).count()

    node = {
        'id': department.id,
        'name': department.name,
        'name_en': department.name_en or '',
        'description': department.description or '',
        'manager': manager_data,
        'manager_name': manager_name,
        'employees': employees_data,
        'employee_count': direct_emp_count,
        'total_employee_count': total_emp_including_subs,
        'children': children_data,
        'children_count': len(children_data),
        'is_active': department.is_active,
    }
    return node


def _get_all_descendant_dept_ids(department):
    """Recursively collect all descendant department IDs (children, grandchildren, etc.)."""
    ids = []
    for child in department.children.all():
        ids.append(child.id)
        ids.extend(_get_all_descendant_dept_ids(child))
    return ids


# =============================================
# OrgChartView
# =============================================

class OrgChartView(PermissionRequiredMixin, views.APIView):
    """
    permission_module = 'hr'
    permission_action = 'view'
    GET /hr/org-chart/
    Returns the full organizational hierarchy as a nested tree.

    Response structure:
    {
        "tree": [
            {
                "id": 1,
                "name": "...",
                "manager_name": "...",
                "manager": { "name": "...", "position": "...", ... },
                "employees": [ { "id": "...", "full_name": "...", "position": "...", ... } ],
                "employee_count": 5,
                "children": [ ... ]
            }
        ]
    }

    Optional query params:
    - include_employees=true|false  (include employee list, default true)
    - department_id=N  (show tree for a specific department only)
    """


    def get(self, request):
        params = request.query_params
        include_employees = params.get('include_employees', 'true').lower() != 'false'
        department_id = params.get('department_id')

        # Determine root departments
        if department_id:
            try:
                root_dept = Department.objects.select_related('manager').get(
                    pk=int(department_id), is_active=True
                )
                tree = [_build_org_node(root_dept, include_employees=include_employees)]
            except (Department.DoesNotExist, ValueError, TypeError):
                return Response(
                    {'error': 'Department not found or invalid ID'},
                    status=404,
                )
        else:
            root_depts = (
                Department.objects
                .filter(parent__isnull=True, is_active=True)
                .select_related('manager')
                .prefetch_related(
                    Prefetch('children', queryset=Department.objects.filter(is_active=True).select_related('manager')),
                    Prefetch('employees', queryset=Employee.objects.filter(is_active=True)),
                )
            )
            tree = [
                _build_org_node(dept, include_employees=include_employees)
                for dept in root_depts
            ]

        return Response({
            'tree': tree,
            'departments': tree,
        })


# =============================================
# OrgStatisticsView
# =============================================

class OrgStatisticsView(PermissionRequiredMixin, views.APIView):
    """
    permission_module = 'hr'
    permission_action = 'view'
    GET /hr/org-chart/stats/
    Returns organizational structure statistics:
    - Total departments and employees
    - Average span of control (employees per manager)
    - Departments with the most employees
    - Organizational depth (maximum nesting level)
    """


    def get(self, request):
        # --- Total counts ---
        total_departments = Department.objects.filter(is_active=True).count()
        # Root-level departments (no parent)
        root_departments = Department.objects.filter(parent__isnull=True, is_active=True).count()
        # Sub-departments (have a parent)
        sub_departments = total_departments - root_departments
        # Total active employees
        total_employees = Employee.objects.filter(is_active=True).count()
        # Employees assigned to departments
        employees_with_dept = Employee.objects.filter(is_active=True, department__isnull=False).count()
        # Employees without department
        employees_without_dept = total_employees - employees_with_dept
        # Departments that have a manager assigned
        departments_with_manager = Department.objects.filter(
            is_active=True, manager__isnull=False
        ).count()

        # --- Average span of control (employees per manager) ---
        # A "manager" is anyone who is assigned as manager of a department
        manager_ids = Department.objects.filter(
            is_active=True, manager__isnull=False
        ).values_list('manager_id', flat=True).distinct()

        if manager_ids:
            span_data = (
                Employee.objects
                .filter(is_active=True, department__manager_id__in=manager_ids)
                .values('department__manager_id')
                .annotate(report_count=Count('id'))
            )
            if span_data.exists():
                avg_span = round(
                    sum(item['report_count'] for item in span_data) / len(span_data), 1
                )
            else:
                avg_span = 0
        else:
            avg_span = 0

        # --- Departments with most employees (top 10) ---
        top_departments = (
            Department.objects
            .filter(is_active=True)
            .annotate(
                emp_count=Count('employees', filter=Q(employees__is_active=True))
            )
            .order_by('-emp_count')[:10]
        )
        departments_by_size = [
            {
                'id': dept.id,
                'name': dept.name,
                'employee_count': dept.emp_count,
            }
            for dept in top_departments
            if dept.emp_count > 0
        ]

        # --- Organizational depth (max nesting level) ---
        max_depth = self._calculate_max_depth()

        # --- Department tree summary by depth level ---
        depth_distribution = self._get_depth_distribution()

        report_data = {
            'total_departments': total_departments,
            'total_employees': total_employees,
            'avg_team_size': avg_span,
            'max_depth': max_depth,
            'summary': {
                'root_departments': root_departments,
                'sub_departments': sub_departments,
                'employees_without_dept': employees_without_dept,
                'departments_with_manager': departments_with_manager,
                'departments_without_manager': total_departments - departments_with_manager,
            },
            'span_of_control': {
                'avg_employees_per_manager': avg_span,
                'assigned_managers_count': len(manager_ids),
            },
            'top_departments_by_size': departments_by_size,
            'depth_info': {
                'max_nesting_level': max_depth,
                'distribution_by_level': depth_distribution,
            },
        }

        return Response(report_data)

    def _calculate_max_depth(self):
        """
        Calculate the maximum nesting depth of the department tree.
        Returns 0 if there are no departments, 1 for root-only departments, etc.
        Uses iterative BFS approach for efficiency.
        """
        roots = list(
            Department.objects.filter(parent__isnull=True, is_active=True).values_list('id', flat=True)
        )
        if not roots:
            return 0

        max_depth = 0
        current_level = roots

        while current_level:
            max_depth += 1
            next_level = list(
                Department.objects.filter(
                    parent_id__in=current_level, is_active=True
                ).values_list('id', flat=True)
            )
            current_level = next_level

        return max_depth

    def _get_depth_distribution(self):
        """
        Get a distribution of departments by their depth level.
        Level 1 = root departments, Level 2 = their children, etc.
        """
        distribution = []
        roots = list(
            Department.objects.filter(parent__isnull=True, is_active=True).values_list('id', flat=True)
        )
        if not roots:
            return distribution

        level = 1
        current_level = roots

        while current_level:
            count = len(current_level)
            distribution.append({
                'level': level,
                'department_count': count,
            })
            level += 1
            current_level = list(
                Department.objects.filter(
                    parent_id__in=current_level, is_active=True
                ).values_list('id', flat=True)
            )

        return distribution