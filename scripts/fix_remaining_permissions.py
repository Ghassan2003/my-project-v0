#!/usr/bin/env python3
"""
Fix #16: Convert remaining legacy permission patterns in:
  - sales/views.py
  - core/views.py
  - users/views.py
  - projects/views.py

Strategies per file:
  sales: Remove get_permissions() overrides (already have PermissionRequiredMixin),
         convert views.APIView classes to use PermissionRequiredMixin,
         remove redundant permission_classes lines.
  core: Most views use IsAuthenticated (dashboard/reports) or IsAdmin (system).
        HealthCheck stays AllowAny (public). Convert to PermissionRequiredMixin.
  users: Mix of AllowAny (auth), IsAuthenticated (profile/2FA), IsAdmin (admin).
         AllowAny views MUST stay as-is (login, register, password reset, invitations).
         IsAuthenticated views stay as-is (self-profile operations).
         IsAdmin views stay as-is (admin user management).
         => For users/ and core/: only convert where it makes sense.
  projects: All views use IsAdminUser or IsAuthenticated + get_permissions().
         Convert all to PermissionRequiredMixin with module='projects'.
"""

import ast
import re
import os

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def read_file(path):
    with open(path, 'r', encoding='utf-8') as f:
        return f.read()

def write_file(path, content):
    with open(path, 'w', encoding='utf-8') as f:
        f.write(content)

def verify_syntax(path):
    """Verify the file parses without syntax errors."""
    with open(path, 'r', encoding='utf-8') as f:
        source = f.read()
    try:
        ast.parse(source)
        return True, None
    except SyntaxError as e:
        return False, str(e)


# ============================================================
# 1. SALES/views.py
# ============================================================
def fix_sales():
    path = os.path.join(BASE, 'backend', 'sales', 'views.py')
    content = read_file(path)
    original = content
    changes = []

    # --- Remove get_permissions() methods from classes that already have PermissionRequiredMixin ---
    # Pattern: remove entire get_permissions method when class has PermissionRequiredMixin
    # We handle these one by one for precision

    # ProductListView - remove get_permissions (already has permission_action dict)
    content = re.sub(
        r'(class ProductListView\(PermissionRequiredMixin, generics\.ListCreateAPIView\):.*?permission_action = \{[^}]+\}\s*\n)'
        r'\s+filter_backends.*?ordering = \[.*?\]\s*\n'
        r'\s+def get_queryset\(self\):.*?return Product\.objects\.all\(\)\s*\n'
        r'\s+def get_serializer_class\(self\):.*?return ProductListSerializer\s*\n'
        r'\s+def get_permissions\(self\):\s*\n\s+if self\.request\.method == \'POST\':\s*\n\s+return \[IsSalesOrAdmin\(\)\]\s*\n\s+return \[permissions\.IsAuthenticated\(\)\]\s*\n',
        r'\1    filter_backends = [filters.SearchFilter, filters.OrderingFilter]\n'
        r'    search_fields = [\'name\', \'unit_price\', \'created_at\']\n'
        r'    ordering_fields = [\'name\', \'unit_price\', \'created_at\']\n'
        r'    ordering = [\'-created_at\']\n\n'
        r'    def get_queryset(self):\n'
        r'        return Product.objects.all()\n\n'
        r'    def get_serializer_class(self):\n'
        r'        if self.request.method == \'POST\':\n'
        r'            return ProductCreateUpdateSerializer\n'
        r'        return ProductListSerializer\n',
        content, flags=re.DOTALL
    )

    # Simpler approach: remove all get_permissions() method blocks
    # Pattern: 4 spaces + def get_permissions(self): ... (ending at next def or class)
    # Since these are inside class bodies, they are indented with 4 spaces

    # Remove get_permissions blocks (4-space indent, 2-level method inside class)
    # These blocks always return IsSalesOrAdmin or IsAuthenticated, which is now handled by PermissionRequiredMixin
    get_perms_pattern = re.compile(
        r'    def get_permissions\(self\):\n'
        r'(?:(?:        .*\n)*)',  # method body lines (8+ spaces)
        re.MULTILINE
    )

    removed_get_perms = get_perms_pattern.sub('', content)
    if removed_get_perms != content:
        changes.append('Removed get_permissions() methods')
        content = removed_get_perms

    # --- Convert CustomerSoftDeleteView: views.APIView + permission_classes -> PermissionRequiredMixin ---
    content = content.replace(
        'class CustomerSoftDeleteView(views.APIView):\n    """DELETE: Soft-delete a customer (admin only)."""\n\n    permission_classes = [permissions.IsAdminUser]',
        'class CustomerSoftDeleteView(PermissionRequiredMixin, views.APIView):\n    """DELETE: Soft-delete a customer (admin only)."""\n\n    permission_module = \'sales\'\n    permission_action = \'delete\''
    )

    # --- SalesOrderDetailView: has PermissionRequiredMixin + permission_classes (redundant) ---
    content = re.sub(
        r'(class SalesOrderDetailView\(PermissionRequiredMixin.*?permission_action = \'view\'\s*\n\s*)serializer_class = SalesOrderDetailSerializer\s*\n\s*permission_classes = \[permissions\.IsAuthenticated\]',
        r'\1serializer_class = SalesOrderDetailSerializer',
        content
    )

    # --- SalesOrderCreateView: has PermissionRequiredMixin + permission_classes (redundant) ---
    content = re.sub(
        r'(class SalesOrderCreateView\(PermissionRequiredMixin.*?permission_action = \'create\'\s*\n\s*)serializer_class = CreateSalesOrderSerializer\s*\n\s*permission_classes = \[IsSalesOrAdmin\]',
        r'\1serializer_class = CreateSalesOrderSerializer',
        content
    )

    # --- SalesOrderStatusView: views.APIView + permission_classes -> PermissionRequiredMixin ---
    # This view has a manual granular check inside post(), keep that. Just convert the class.
    # It uses IsSalesOrAdmin which maps to 'sales' 'edit'
    content = content.replace(
        'class SalesOrderStatusView(views.APIView):\n    """POST: Change order status (confirm/ship/deliver/cancel).\n\n    Uses require_permission decorator for granular RBAC enforcement.\n    """\n\n    permission_classes = [IsSalesOrAdmin]',
        'class SalesOrderStatusView(PermissionRequiredMixin, views.APIView):\n    """POST: Change order status (confirm/ship/deliver/cancel).\n\n    Uses require_permission decorator for granular RBAC enforcement.\n    """\n\n    permission_module = \'sales\'\n    permission_action = \'edit\''
    )

    # --- SalesOrderUpdateView: has PermissionRequiredMixin + permission_classes (redundant) ---
    content = re.sub(
        r'(class SalesOrderUpdateView\(PermissionRequiredMixin.*?permission_action = \'edit\'\s*\n\s*)permission_classes = \[IsSalesOrAdmin\]\s*\n\s*serializer_class',
        r'\1serializer_class',
        content
    )

    # --- SalesOrderDeleteView: views.APIView + permission_classes -> PermissionRequiredMixin ---
    content = content.replace(
        'class SalesOrderDeleteView(views.APIView):\n    """DELETE: Delete a draft sales order (admin only, with granular check)."""\n\n    permission_classes = [permissions.IsAdminUser]',
        'class SalesOrderDeleteView(PermissionRequiredMixin, views.APIView):\n    """DELETE: Delete a draft sales order (admin only, with granular check)."""\n\n    permission_module = \'sales\'\n    permission_action = \'delete\''
    )

    # --- SalesReturnDetailView: has PermissionRequiredMixin + permission_classes (redundant) ---
    content = re.sub(
        r'(class SalesReturnDetailView\(PermissionRequiredMixin.*?permission_action = \'view\'\s*\n\s*)serializer_class = SalesReturnDetailSerializer\s*\n\s*permission_classes = \[permissions\.IsAuthenticated\]',
        r'\1serializer_class = SalesReturnDetailSerializer',
        content
    )

    # --- SalesReturnUpdateView: has PermissionRequiredMixin + permission_classes (redundant) ---
    content = re.sub(
        r'(class SalesReturnUpdateView\(PermissionRequiredMixin.*?permission_action = \'edit\'\s*\n\s*)serializer_class = SalesReturnDetailSerializer\s*\n\s*permission_classes = \[IsSalesOrAdmin\]',
        r'\1serializer_class = SalesReturnDetailSerializer',
        content
    )

    # --- SalesReturnProcessView: views.APIView + permission_classes -> PermissionRequiredMixin ---
    content = content.replace(
        'class SalesReturnProcessView(views.APIView):\n    """POST: Process a sales return (approve/process/reject/cancel).\n\n    Uses granular permission check for approve action.\n    """\n\n    permission_classes = [IsSalesOrAdmin]',
        'class SalesReturnProcessView(PermissionRequiredMixin, views.APIView):\n    """POST: Process a sales return (approve/process/reject/cancel).\n\n    Uses granular permission check for approve action.\n    """\n\n    permission_module = \'sales\'\n    permission_action = \'edit\''
    )

    # --- DeliveryOrderStatusView: views.APIView + permission_classes -> PermissionRequiredMixin ---
    content = content.replace(
        'class DeliveryOrderStatusView(views.APIView):\n    """POST: Change delivery order status.\n\n    Uses granular permission check for status changes.\n    """\n\n    permission_classes = [IsSalesOrAdmin]',
        'class DeliveryOrderStatusView(PermissionRequiredMixin, views.APIView):\n    """POST: Change delivery order status.\n\n    Uses granular permission check for status changes.\n    """\n\n    permission_module = \'sales\'\n    permission_action = \'edit\''
    )

    # --- CustomerExportView: has @require_permission decorator + permission_classes (redundant) ---
    content = content.replace(
        '@require_permission(\'sales\', \'export\')\nclass CustomerExportView(views.APIView):\n    """GET: Export customers to Excel."""\n\n    permission_classes = [IsSalesOrAdmin]',
        '@require_permission(\'sales\', \'export\')\nclass CustomerExportView(PermissionRequiredMixin, views.APIView):\n    """GET: Export customers to Excel."""\n\n    permission_module = \'sales\'\n    permission_action = \'export\''
    )

    # --- SalesOrderExportView: has @require_permission decorator + permission_classes (redundant) ---
    content = content.replace(
        '@require_permission(\'sales\', \'export\')\nclass SalesOrderExportView(views.APIView):\n    """GET: Export sales orders to Excel."""\n\n    permission_classes = [IsSalesOrAdmin]',
        '@require_permission(\'sales\', \'export\')\nclass SalesOrderExportView(PermissionRequiredMixin, views.APIView):\n    """GET: Export sales orders to Excel."""\n\n    permission_module = \'sales\'\n    permission_action = \'export\''
    )

    # --- SalesStatsView: has @require_permission + permission_classes (redundant) ---
    content = content.replace(
        '@require_permission(\'sales\', \'view\')\nclass SalesStatsView(generics.GenericAPIView):\n    """GET: Sales statistics for dashboard."""\n\n    permission_classes = [permissions.IsAuthenticated]\n    serializer_class = SalesStatsSerializer',
        '@require_permission(\'sales\', \'view\')\nclass SalesStatsView(PermissionRequiredMixin, generics.GenericAPIView):\n    """GET: Sales statistics for dashboard."""\n\n    permission_module = \'sales\'\n    permission_action = \'view\'\n    serializer_class = SalesStatsSerializer'
    )

    # --- Remove unused import of IsSalesOrAdmin if no longer referenced ---
    # Check if IsSalesOrAdmin is still used anywhere in the file
    if 'IsSalesOrAdmin' not in content:
        content = re.sub(r'from users\.permissions import IsSalesOrAdmin\s*\n', '', content)
        changes.append('Removed unused IsSalesOrAdmin import')

    # Clean up: remove blank lines left behind (3+ consecutive blank lines -> 2)
    content = re.sub(r'\n{4,}', '\n\n\n', content)

    if content != original:
        write_file(path, content)
        ok, err = verify_syntax(path)
        if not ok:
            print(f'  SYNTAX ERROR in sales/views.py: {err}')
            write_file(path, original)  # revert
            return False
        print(f'  sales/views.py: {len(changes)} changes applied, syntax OK')
        return True
    else:
        print('  sales/views.py: already clean, no changes needed')
        return True


# ============================================================
# 2. PROJECTS/views.py
# ============================================================
def fix_projects():
    path = os.path.join(BASE, 'backend', 'projects', 'views.py')
    content = read_file(path)
    original = content

    # Step 1: Add PermissionRequiredMixin import
    if 'from core.decorators import PermissionRequiredMixin' not in content:
        # Add after the serializers import block
        content = content.replace(
            'from .serializers import (',
            'from core.decorators import PermissionRequiredMixin\n\nfrom .serializers import ('
        )

    # Step 2: Remove all get_permissions() methods
    get_perms_pattern = re.compile(
        r'    def get_permissions\(self\):\n'
        r'(?:(?:        .*\n)*)',
        re.MULTILINE
    )
    content = get_perms_pattern.sub('', content)

    # Step 3: Define a mapping of class name -> (bases_replace, permission_module, permission_action)
    # For views that use IsAdminUser -> admin action
    # For views that use IsAuthenticated -> view action

    # Let's parse class definitions and their permission_classes
    # Projects with IsAdminUser: admin-level operations
    admin_views = [
        'ProjectCreateView', 'ProjectUpdateView', 'ProjectDeleteView',
        'ProjectTaskCreateView', 'ProjectTaskUpdateView', 'ProjectTaskDeleteView',
        'TaskCommentDeleteView',
        'ProjectExpenseCreateView', 'ProjectExpenseDeleteView',
        'ProjectExportView',
        'ProjectPhaseCreateUpdateView', 'ProjectPhaseDeleteView',
        'ProjectMilestoneCreateUpdateView', 'ProjectMilestoneDeleteView',
        'BudgetItemCreateView', 'BudgetItemDeleteView',
        'ProjectRiskCreateUpdateView', 'ProjectRiskDeleteView',
        'TimeEntryCreateView', 'TimeEntryDeleteView',
        'ProjectContractCreateUpdateView', 'ProjectContractDeleteView',
        'ProjectDocumentCreateView', 'ProjectDocumentDeleteView',
    ]
    # Views with IsAuthenticated: read-only
    read_views = [
        'ProjectListView', 'ProjectDetailView', 'ProjectTaskListView',
        'ProjectTaskDetailView', 'TaskCommentListView', 'TaskCommentDetailView',
        'ProjectExpenseListView', 'ProjectExpenseDetailView',
        'ProjectStatsView', 'GanttTaskView',
        'ProjectPhaseListView', 'ProjectPhaseDetailView',
        'ProjectMilestoneListView', 'ProjectMilestoneDetailView',
        'BudgetItemListView',
        'ProjectRiskListView', 'ProjectRiskDetailView',
        'TimeEntryListView',
        'ProjectContractListView', 'ProjectContractDetailView',
        'ProjectDocumentListView',
        'ProjectEVMView',
    ]

    # Convert each class:
    for cls_name in admin_views:
        # Determine the action based on the class name
        if 'Delete' in cls_name:
            action = 'delete'
        elif 'Create' in cls_name or 'Update' in cls_name:
            action = 'edit'  # both create and update map to 'edit' permission
        elif 'Export' in cls_name:
            action = 'export'
        else:
            action = 'edit'

        # Replace class definition to add PermissionRequiredMixin
        # Pattern: class X(generics.YYY): or class X(views.APIView):
        pattern = rf'(class {cls_name}\()'
        replacement = rf'PermissionRequiredMixin, '
        # Find and replace the class opening
        content_new = re.sub(
            rf'class {cls_name}\(([^)]+)\):',
            lambda m: f'class {cls_name}(PermissionRequiredMixin, {m.group(1)}):',
            content
        )
        if content_new != content:
            content = content_new
            # Now remove permission_classes and add permission_module/action
            # Find the class and modify it
            # Remove permission_classes = [permissions.IsAdminUser]
            content = re.sub(
                rf'(class {cls_name}\(PermissionRequiredMixin, [^)]+\):(?:(?:\n    [^ ].*|\n(?=\n))*?))\n    permission_classes = \[permissions\.IsAdminUser\]\n',
                rf'\1\n    permission_module = \'projects\'\n    permission_action = \'{action}\'\n',
                content
            )

    for cls_name in read_views:
        content_new = re.sub(
            rf'class {cls_name}\(([^)]+)\):',
            lambda m: f'class {cls_name}(PermissionRequiredMixin, {m.group(1)}):',
            content
        )
        if content_new != content:
            content = content_new
            # Remove permission_classes = [permissions.IsAuthenticated]
            content = re.sub(
                rf'(class {cls_name}\(PermissionRequiredMixin, [^)]+\):(?:(?:\n    [^ ].*|\n(?=\n))*?))\n    permission_classes = \[permissions\.IsAuthenticated\]\n',
                rf'\1\n    permission_module = \'projects\'\n    permission_action = \'view\'\n',
                content
            )

    # Clean up: remove blank lines left behind
    content = re.sub(r'\n{4,}', '\n\n\n', content)

    if content != original:
        write_file(path, content)
        ok, err = verify_syntax(path)
        if not ok:
            print(f'  SYNTAX ERROR in projects/views.py: {err}')
            write_file(path, original)  # revert
            return False
        print(f'  projects/views.py: converted, syntax OK')
        return True
    else:
        print('  projects/views.py: already clean')
        return True


# ============================================================
# 3. CORE/views.py
# ============================================================
def fix_core():
    path = os.path.join(BASE, 'backend', 'core', 'views.py')
    content = read_file(path)
    original = content

    # Add PermissionRequiredMixin import
    if 'from core.decorators import PermissionRequiredMixin' not in content:
        content = content.replace(
            'from users.permissions import IsAdmin',
            'from core.decorators import PermissionRequiredMixin\nfrom users.permissions import IsAdmin'
        )

    # HealthCheckView: AllowAny - keep as-is, do NOT convert (public health check)

    # SystemInfoView: IsAuthenticated + IsAdmin -> admin-level
    content = content.replace(
        'class SystemInfoView(views.APIView):\n    """GET: System information."""\n    permission_classes = [permissions.IsAuthenticated, IsAdmin]',
        'class SystemInfoView(PermissionRequiredMixin, views.APIView):\n    """GET: System information."""\n\n    permission_module = \'core\'\n    permission_action = \'edit\''
    )

    # SystemBackupView: IsAdmin -> admin-level
    content = content.replace(
        'class SystemBackupView(views.APIView):\n    """POST: Create database backup."""\n    permission_classes = [IsAdmin]',
        'class SystemBackupView(PermissionRequiredMixin, views.APIView):\n    """POST: Create database backup."""\n\n    permission_module = \'core\'\n    permission_action = \'edit\''
    )

    # DashboardStatsView: IsAuthenticated -> view (cross-module dashboard)
    content = content.replace(
        '@method_decorator(cache_page(300), name=\'get\')\nclass DashboardStatsView(views.APIView):\n    """GET: Dashboard statistics with date filtering."""\n    permission_classes = [permissions.IsAuthenticated]',
        '@method_decorator(cache_page(300), name=\'get\')\nclass DashboardStatsView(PermissionRequiredMixin, views.APIView):\n    """GET: Dashboard statistics with date filtering."""\n\n    permission_module = \'dashboard\'\n    permission_action = \'view\''
    )

    # DashboardLiveStatsView: IsAuthenticated
    content = content.replace(
        '@method_decorator(cache_page(30), name=\'get\')\nclass DashboardLiveStatsView(views.APIView):\n    """GET: Lightweight live stats for dashboard auto-refresh."""\n    permission_classes = [permissions.IsAuthenticated]',
        '@method_decorator(cache_page(30), name=\'get\')\nclass DashboardLiveStatsView(PermissionRequiredMixin, views.APIView):\n    """GET: Lightweight live stats for dashboard auto-refresh."""\n\n    permission_module = \'dashboard\'\n    permission_action = \'view\''
    )

    # PDFReportView: IsAuthenticated
    content = content.replace(
        'class PDFReportView(views.APIView):\n    """Generic PDF report generator for all modules."""\n    permission_classes = [permissions.IsAuthenticated]',
        'class PDFReportView(PermissionRequiredMixin, views.APIView):\n    """Generic PDF report generator for all modules."""\n\n    permission_module = \'reports\'\n    permission_action = \'export\''
    )

    # CashFlowPDFView: IsAuthenticated
    content = content.replace(
        'class CashFlowPDFView(views.APIView):\n    """GET: Generate cash flow statement PDF."""\n    permission_classes = [permissions.IsAuthenticated]',
        'class CashFlowPDFView(PermissionRequiredMixin, views.APIView):\n    """GET: Generate cash flow statement PDF."""\n\n    permission_module = \'reports\'\n    permission_action = \'export\''
    )

    # EnhancedIncomeStatementPDFView: IsAuthenticated
    content = content.replace(
        'class EnhancedIncomeStatementPDFView(views.APIView):\n    """GET: Enhanced income statement PDF."""\n    permission_classes = [permissions.IsAuthenticated]',
        'class EnhancedIncomeStatementPDFView(PermissionRequiredMixin, views.APIView):\n    """GET: Enhanced income statement PDF."""\n\n    permission_module = \'reports\'\n    permission_action = \'export\''
    )

    # EnhancedBalanceSheetPDFView: IsAuthenticated
    content = content.replace(
        'class EnhancedBalanceSheetPDFView(views.APIView):\n    """GET: Enhanced balance sheet PDF."""\n    permission_classes = [permissions.IsAuthenticated]',
        'class EnhancedBalanceSheetPDFView(PermissionRequiredMixin, views.APIView):\n    """GET: Enhanced balance sheet PDF."""\n\n    permission_module = \'reports\'\n    permission_action = \'export\''
    )

    # CashFlowAPIView: IsAuthenticated (with cache decorator)
    content = content.replace(
        '@method_decorator(cache_page(900), name=\'get\')\nclass CashFlowAPIView(views.APIView):\n    """GET: Cash flow statement data (JSON)."""\n    permission_classes = [permissions.IsAuthenticated]',
        '@method_decorator(cache_page(900), name=\'get\')\nclass CashFlowAPIView(PermissionRequiredMixin, views.APIView):\n    """GET: Cash flow statement data (JSON)."""\n\n    permission_module = \'accounting\'\n    permission_action = \'view\''
    )

    # SalesAnalyticsView: IsAuthenticated (with cache decorator)
    content = content.replace(
        '@method_decorator(cache_page(900), name=\'get\')\nclass SalesAnalyticsView(views.APIView):\n    """GET /api/reports/sales-analytics/ - Monthly sales, top products, customer categories."""\n    permission_classes = [permissions.IsAuthenticated]',
        '@method_decorator(cache_page(900), name=\'get\')\nclass SalesAnalyticsView(PermissionRequiredMixin, views.APIView):\n    """GET /api/reports/sales-analytics/ - Monthly sales, top products, customer categories."""\n\n    permission_module = \'reports\'\n    permission_action = \'view\''
    )

    # FinancialAnalyticsView: IsAuthenticated (with cache decorator)
    content = content.replace(
        '@method_decorator(cache_page(900), name=\'get\')\nclass FinancialAnalyticsView(views.APIView):\n    """GET /api/reports/financial-analytics/ - Income/expenses, margins, KPIs."""\n    permission_classes = [permissions.IsAuthenticated]',
        '@method_decorator(cache_page(900), name=\'get\')\nclass FinancialAnalyticsView(PermissionRequiredMixin, views.APIView):\n    """GET /api/reports/financial-analytics/ - Income/expenses, margins, KPIs."""\n\n    permission_module = \'reports\'\n    permission_action = \'view\''
    )

    # HRAnalyticsView: IsAuthenticated (with cache decorator)
    content = content.replace(
        '@method_decorator(cache_page(300), name=\'get\')\nclass HRAnalyticsView(views.APIView):\n    """GET /api/reports/hr-analytics/ - Attendance, employee distribution."""\n    permission_classes = [permissions.IsAuthenticated]',
        '@method_decorator(cache_page(300), name=\'get\')\nclass HRAnalyticsView(PermissionRequiredMixin, views.APIView):\n    """GET /api/reports/hr-analytics/ - Attendance, employee distribution."""\n\n    permission_module = \'reports\'\n    permission_action = \'view\''
    )

    # Check if IsAdmin import is still needed
    if 'IsAdmin' not in content:
        content = re.sub(r'from users\.permissions import IsAdmin\s*\n', '', content)

    # Check if permissions is still needed (for AllowAny in HealthCheck)
    if 'permissions.AllowAny' not in content and 'permissions.Is' not in content:
        # Remove 'permissions' from rest_framework import
        content = re.sub(r'from rest_framework import views, status, permissions\n', 'from rest_framework import views, status\n', content)

    # Clean up blank lines
    content = re.sub(r'\n{4,}', '\n\n\n', content)

    if content != original:
        write_file(path, content)
        ok, err = verify_syntax(path)
        if not ok:
            print(f'  SYNTAX ERROR in core/views.py: {err}')
            write_file(path, original)
            return False
        print(f'  core/views.py: converted, syntax OK')
        return True
    else:
        print('  core/views.py: already clean')
        return True


# ============================================================
# 4. USERS/views.py
# ============================================================
def fix_users():
    """
    users/views.py strategy:
    - AllowAny views (login, register, password reset, invitation accept):
      MUST stay as-is. These are public endpoints.
    - IsAuthenticated views (profile, 2FA, password change):
      These operate on the current user's own data.
      Converting to PermissionRequiredMixin with module='users' is correct.
    - IsAdmin views (user management, permissions, roles):
      Converting to PermissionRequiredMixin with module='users' and action='edit'/'delete'/'create'.
    """
    path = os.path.join(BASE, 'backend', 'users', 'views.py')
    content = read_file(path)
    original = content

    # Add PermissionRequiredMixin import if not present
    if 'from core.decorators import PermissionRequiredMixin' not in content:
        content = content.replace(
            'from .permissions import (',
            'from core.decorators import PermissionRequiredMixin\n\nfrom .permissions import ('
        )

    # === Views to KEEP as AllowAny (DO NOT convert) ===
    # LoginView, TwoFactorLoginView, ForgotPasswordView, ResetPasswordView,
    # OwnerRegisterAvailabilityView, OwnerRegisterView, InvitationAcceptView

    # === IsAuthenticated views (self-profile operations) ===
    # These use IsAuthenticated to ensure user can only access own data.
    # We convert to PermissionRequiredMixin with module='users', action='view'/'edit'

    # UserProfileView: IsAuthenticated + IsOwnerOrAdmin
    content = content.replace(
        'class UserProfileView(generics.RetrieveUpdateAPIView):\n    """API endpoint for viewing and updating the authenticated user\'s profile."""\n\n    serializer_class = UserSerializer\n    permission_classes = [IsAuthenticated, IsOwnerOrAdmin]',
        'class UserProfileView(PermissionRequiredMixin, generics.RetrieveUpdateAPIView):\n    """API endpoint for viewing and updating the authenticated user\'s profile."""\n\n    serializer_class = UserSerializer\n    permission_module = \'users\'\n    permission_action = {\'get\': \'view\', \'put\': \'edit\', \'patch\': \'edit\'}'
    )

    # ChangePasswordView: IsAuthenticated
    content = content.replace(
        'class ChangePasswordView(APIView):\n    """API endpoint for changing the authenticated user\'s password."""\n\n    permission_classes = [IsAuthenticated]',
        'class ChangePasswordView(PermissionRequiredMixin, APIView):\n    """API endpoint for changing the authenticated user\'s password."""\n\n    permission_module = \'users\'\n    permission_action = \'edit\''
    )

    # TwoFactorSetupView: IsAuthenticated
    content = content.replace(
        'class TwoFactorSetupView(APIView):\n    """POST: Initiate 2FA setup - generates TOTP secret and backup codes."""\n\n    permission_classes = [IsAuthenticated]',
        'class TwoFactorSetupView(PermissionRequiredMixin, APIView):\n    """POST: Initiate 2FA setup - generates TOTP secret and backup codes."""\n\n    permission_module = \'users\'\n    permission_action = \'edit\''
    )

    # TwoFactorVerifyView: IsAuthenticated
    content = content.replace(
        'class TwoFactorVerifyView(APIView):\n    """POST: Verify TOTP code and enable 2FA."""\n\n    permission_classes = [IsAuthenticated]',
        'class TwoFactorVerifyView(PermissionRequiredMixin, APIView):\n    """POST: Verify TOTP code and enable 2FA."""\n\n    permission_module = \'users\'\n    permission_action = \'edit\''
    )

    # TwoFactorStatusView: IsAuthenticated
    content = content.replace(
        'class TwoFactorStatusView(APIView):\n    """GET: Check 2FA status for current user."""\n\n    permission_classes = [IsAuthenticated]',
        'class TwoFactorStatusView(PermissionRequiredMixin, APIView):\n    """GET: Check 2FA status for current user."""\n\n    permission_module = \'users\'\n    permission_action = \'view\''
    )

    # TwoFactorDisableView: IsAuthenticated
    content = content.replace(
        'class TwoFactorDisableView(APIView):\n    """POST: Disable 2FA for current user."""\n\n    permission_classes = [IsAuthenticated]',
        'class TwoFactorDisableView(PermissionRequiredMixin, APIView):\n    """POST: Disable 2FA for current user."""\n\n    permission_module = \'users\'\n    permission_action = \'edit\''
    )

    # CheckPermissionView: IsAuthenticated
    content = content.replace(
        'class CheckPermissionView(APIView):\n    """POST: Check if current user has a specific permission."""\n\n    permission_classes = [IsAuthenticated]',
        'class CheckPermissionView(PermissionRequiredMixin, APIView):\n    """POST: Check if current user has a specific permission."""\n\n    permission_module = \'users\'\n    permission_action = \'view\''
    )

    # UserPermissionsView: IsAuthenticated
    content = content.replace(
        'class UserPermissionsView(APIView):\n    """GET: Get current user\'s permissions."""\n\n    permission_classes = [IsAuthenticated]',
        'class UserPermissionsView(PermissionRequiredMixin, APIView):\n    """GET: Get current user\'s permissions."""\n\n    permission_module = \'users\'\n    permission_action = \'view\''
    )

    # PasswordPolicyInfoView: IsAuthenticated
    content = content.replace(
        'class PasswordPolicyInfoView(APIView):\n    """GET: Get password policy info (for all authenticated users)."""\n\n    permission_classes = [IsAuthenticated]',
        'class PasswordPolicyInfoView(PermissionRequiredMixin, APIView):\n    """GET: Get password policy info (for all authenticated users)."""\n\n    permission_module = \'users\'\n    permission_action = \'view\''
    )

    # InvitationListView: IsAuthenticated (with manual role check inside)
    content = content.replace(
        'class InvitationListView(APIView):\n    """List all invitations (admin/HR only)."""\n    permission_classes = [IsAuthenticated]',
        'class InvitationListView(PermissionRequiredMixin, APIView):\n    """List all invitations (admin/HR only)."""\n\n    permission_module = \'users\'\n    permission_action = \'view\''
    )

    # InvitationCreateView: IsAuthenticated (with get_permissions that we should remove)
    # Remove the redundant get_permissions method
    content = re.sub(
        r'(class InvitationCreateView\(PermissionRequiredMixin, APIView\):.*?permission_action = \'create\'\s*\n)'
        r'\s+def get_permissions\(self\):\s*\n\s+if self\.request\.method == \'GET\':\s*\n\s+return \[IsAuthenticated\(\)\]\s*\n\s+return \[IsAuthenticated\(\)\]\s*\n',
        r'\1',
        content, flags=re.DOTALL
    )

    # InvitationCancelView: IsAuthenticated
    content = content.replace(
        'class InvitationCancelView(APIView):\n    """Cancel a pending invitation (admin/HR only)."""\n    permission_classes = [IsAuthenticated]',
        'class InvitationCancelView(PermissionRequiredMixin, APIView):\n    """Cancel a pending invitation (admin/HR only)."""\n\n    permission_module = \'users\'\n    permission_action = \'delete\''
    )

    # === IsAdmin views (admin user management) ===
    # RegisterView: IsAdmin
    content = content.replace(
        'class RegisterView(generics.CreateAPIView):\n    """API endpoint for registering a new user. Only admin users can create new accounts."""\n\n    queryset = User.objects.all()\n    permission_classes = [IsAdmin]\n    serializer_class = UserRegistrationSerializer',
        'class RegisterView(PermissionRequiredMixin, generics.CreateAPIView):\n    """API endpoint for registering a new user. Only admin users can create new accounts."""\n\n    queryset = User.objects.all()\n    permission_module = \'users\'\n    permission_action = \'create\'\n    serializer_class = UserRegistrationSerializer'
    )

    # UserListView: IsAdmin
    content = content.replace(
        'class UserListView(generics.ListAPIView):\n    """API endpoint for listing all users (admin only)."""\n\n    queryset = User.objects.all()\n    permission_classes = [IsAdmin]\n    serializer_class = UserAdminSerializer',
        'class UserListView(PermissionRequiredMixin, generics.ListAPIView):\n    """API endpoint for listing all users (admin only)."""\n\n    queryset = User.objects.all()\n    permission_module = \'users\'\n    permission_action = \'view\'\n    serializer_class = UserAdminSerializer'
    )

    # UserDetailView: IsAdmin
    content = content.replace(
        'class UserDetailView(generics.RetrieveAPIView):\n    """API endpoint for viewing a specific user\'s details."""\n\n    queryset = User.objects.all()\n    permission_classes = [IsAdmin]\n    serializer_class = UserAdminSerializer',
        'class UserDetailView(PermissionRequiredMixin, generics.RetrieveAPIView):\n    """API endpoint for viewing a specific user\'s details."""\n\n    queryset = User.objects.all()\n    permission_module = \'users\'\n    permission_action = \'view\'\n    serializer_class = UserAdminSerializer'
    )

    # UserAdminUpdateView: IsAdmin
    content = content.replace(
        'class UserAdminUpdateView(generics.UpdateAPIView):\n    """PUT/PATCH: Admin can update user details (role, department, etc.)."""\n\n    queryset = User.objects.all()\n    permission_classes = [IsAdmin]\n    serializer_class = UserAdminSerializer',
        'class UserAdminUpdateView(PermissionRequiredMixin, generics.UpdateAPIView):\n    """PUT/PATCH: Admin can update user details (role, department, etc.)."""\n\n    queryset = User.objects.all()\n    permission_module = \'users\'\n    permission_action = \'edit\'\n    serializer_class = UserAdminSerializer'
    )

    # UserDeactivateView: IsAdmin
    content = content.replace(
        'class UserDeactivateView(APIView):\n    """API endpoint for toggling user active status (admin only)."""\n\n    permission_classes = [IsAdmin]',
        'class UserDeactivateView(PermissionRequiredMixin, APIView):\n    """API endpoint for toggling user active status (admin only)."""\n\n    permission_module = \'users\'\n    permission_action = \'delete\''
    )

    # UserCreateByAdminView: IsAdmin
    content = content.replace(
        'class UserCreateByAdminView(generics.CreateAPIView):\n    """Admin can create users with full control."""\n\n    queryset = User.objects.all()\n    permission_classes = [IsAdmin]\n    serializer_class = UserCreateByAdminSerializer',
        'class UserCreateByAdminView(PermissionRequiredMixin, generics.CreateAPIView):\n    """Admin can create users with full control."""\n\n    queryset = User.objects.all()\n    permission_module = \'users\'\n    permission_action = \'create\'\n    serializer_class = UserCreateByAdminSerializer'
    )

    # UserExportView: IsAdmin
    content = content.replace(
        'class UserExportView(APIView):\n    """GET: Export users to Excel."""\n\n    permission_classes = [IsAdmin]',
        'class UserExportView(PermissionRequiredMixin, APIView):\n    """GET: Export users to Excel."""\n\n    permission_module = \'users\'\n    permission_action = \'export\''
    )

    # AdminResetTwoFactorView: IsAdmin
    content = content.replace(
        'class AdminResetTwoFactorView(APIView):\n    """POST: Admin can reset 2FA for any user."""\n\n    permission_classes = [IsAdmin]',
        'class AdminResetTwoFactorView(PermissionRequiredMixin, APIView):\n    """POST: Admin can reset 2FA for any user."""\n\n    permission_module = \'users\'\n    permission_action = \'edit\''
    )

    # AdminForceChangePasswordView: IsAdmin
    content = content.replace(
        'class AdminForceChangePasswordView(APIView):\n    """POST: Admin can force user to change password on next login."""\n\n    permission_classes = [IsAdmin]',
        'class AdminForceChangePasswordView(PermissionRequiredMixin, APIView):\n    """POST: Admin can force user to change password on next login."""\n\n    permission_module = \'users\'\n    permission_action = \'edit\''
    )

    # PermissionListView: IsAdmin
    content = content.replace(
        'class PermissionListView(generics.ListAPIView):\n    """GET: List all available permissions (admin only)."""\n\n    queryset = Permission.objects.all()\n    permission_classes = [IsAdmin]\n    serializer_class = PermissionSerializer',
        'class PermissionListView(PermissionRequiredMixin, generics.ListAPIView):\n    """GET: List all available permissions (admin only)."""\n\n    queryset = Permission.objects.all()\n    permission_module = \'users\'\n    permission_action = \'view\'\n    serializer_class = PermissionSerializer'
    )

    # RolePermissionListView: IsAdmin
    content = content.replace(
        'class RolePermissionListView(generics.ListAPIView):\n    """GET: List permissions for a specific role."""\n\n    permission_classes = [IsAdmin]\n    serializer_class = RolePermissionSerializer',
        'class RolePermissionListView(PermissionRequiredMixin, generics.ListAPIView):\n    """GET: List permissions for a specific role."""\n\n    permission_module = \'users\'\n    permission_action = \'view\'\n    serializer_class = RolePermissionSerializer'
    )

    # AllRolePermissionsView: IsAdmin
    content = content.replace(
        'class AllRolePermissionsView(APIView):\n    """GET: Get all role-permission mappings grouped by role."""\n\n    permission_classes = [IsAdmin]',
        'class AllRolePermissionsView(PermissionRequiredMixin, APIView):\n    """GET: Get all role-permission mappings grouped by role."""\n\n    permission_module = \'users\'\n    permission_action = \'view\''
    )

    # UpdateRolePermissionsView: IsAdmin
    content = content.replace(
        'class UpdateRolePermissionsView(APIView):\n    """PUT: Update permissions for a specific role."""\n\n    permission_classes = [IsAdmin]',
        'class UpdateRolePermissionsView(PermissionRequiredMixin, APIView):\n    """PUT: Update permissions for a specific role."""\n\n    permission_module = \'users\'\n    permission_action = \'edit\''
    )

    # PasswordPolicyView: IsAdmin
    content = content.replace(
        'class PasswordPolicyView(APIView):\n    """GET/PUT: View and update password policy settings."""\n\n    permission_classes = [IsAdmin]',
        'class PasswordPolicyView(PermissionRequiredMixin, APIView):\n    """GET/PUT: View and update password policy settings."""\n\n    permission_module = \'users\'\n    permission_action = \'edit\''
    )

    # SeedPermissionsView: IsAdmin
    content = content.replace(
        'class SeedPermissionsView(APIView):\n    """POST: Seed all default permissions (admin only)."""\n\n    permission_classes = [IsAdmin]',
        'class SeedPermissionsView(PermissionRequiredMixin, APIView):\n    """POST: Seed all default permissions (admin only)."""\n\n    permission_module = \'users\'\n    permission_action = \'edit\''
    )

    # InvitationCreateView: was IsAuthenticated, convert
    content = content.replace(
        'class InvitationCreateView(APIView):\n    """Create employee invitation (admin/HR only)."""\n    permission_classes = [IsAuthenticated]',
        'class InvitationCreateView(PermissionRequiredMixin, APIView):\n    """Create employee invitation (admin/HR only)."""\n\n    permission_module = \'users\'\n    permission_action = \'create\''
    )

    # Clean up blank lines
    content = re.sub(r'\n{4,}', '\n\n\n', content)

    if content != original:
        write_file(path, content)
        ok, err = verify_syntax(path)
        if not ok:
            print(f'  SYNTAX ERROR in users/views.py: {err}')
            write_file(path, original)
            return False
        print(f'  users/views.py: converted, syntax OK')
        return True
    else:
        print('  users/views.py: already clean')
        return True


# ============================================================
# MAIN
# ============================================================
if __name__ == '__main__':
    print('=' * 60)
    print('Fix #16: Convert remaining legacy permission patterns')
    print('=' * 60)

    results = {}

    print('\n--- sales/views.py ---')
    results['sales'] = fix_sales()

    print('\n--- projects/views.py ---')
    results['projects'] = fix_projects()

    print('\n--- core/views.py ---')
    results['core'] = fix_core()

    print('\n--- users/views.py ---')
    results['users'] = fix_users()

    print('\n' + '=' * 60)
    print('Results:')
    for mod, ok in results.items():
        status = 'OK' if ok else 'FAILED'
        print(f'  {mod}: {status}')

    all_ok = all(results.values())
    print(f'\nOverall: {"ALL OK" if all_ok else "SOME FAILED"}')