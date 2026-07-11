"""
Permission decorators and mixins for granular access control.
يوفر أدوات للتحقق من الصلاحيات المفصّلة على مستوى API.
"""

import logging
from functools import wraps
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from users.permissions import user_has_module_permission

logger = logging.getLogger(__name__)


# ===== وحدة (module) للعرض في رسائل الخطأ =====
_MODULE_LABELS = {
    'sales': 'المبيعات',
    'purchases': 'المشتريات',
    'accounting': 'المحاسبة',
    'hr': 'الموارد البشرية',
    'documents': 'المستندات',
    'projects': 'المشاريع',
    'pos': 'نقاط البيع',
    'payments': 'المدفوعات',
    'payroll': 'الرواتب والأجور',
    'invoicing': 'الفواتير',
    'dashboard': 'لوحة التحكم',
    'users': 'إدارة المستخدمين',
    'permissions': 'إدارة الصلاحيات',
    'reports': 'التقارير',
    'backup': 'النسخ الاحتياطي',
    'notifications': 'الإشعارات',
    'auditlog': 'سجل التدقيق',
    'core': 'النظام',
    'maintenance': 'الصيانة',
    'videos': 'الفيديوهات التعليمية',
    'attachments': 'المرفقات',
    'tenders': 'المناقصات',
    'importexport': 'الاستيراد والتصدير',
    'equipmaint': 'صيانة المعدات',
    'crm': 'إدارة العملاء',
    'analytics': 'التحليلات',
    'chatbot': 'المساعد الذكي',
    'startup_finance': 'تمويل الشركات الناشئة',
}

# ===== إجراء (action) للعرض في رسائل الخطأ =====
_ACTION_LABELS = {
    'view': 'عرض',
    'create': 'إنشاء',
    'edit': 'تعديل',
    'delete': 'حذف',
    'export': 'تصدير',
    'approve': 'اعتماد',
    'manage': 'إدارة كاملة',
}


def _get_module_label(module):
    """إرجاع التسمية العربية للوحدة."""
    return _MODULE_LABELS.get(module, module)


def _get_action_label(action):
    """إرجاع التسمية العربية للإجراء."""
    return _ACTION_LABELS.get(action, action)


def _build_denied_message(module, action):
    """بناء رسالة خطأ واضحة بالعربية عند رفض الصلاحية."""
    module_label = _get_module_label(module)
    action_label = _get_action_label(action)
    return (
        f'ليس لديك صلاحية "{action_label}" على وحدة "{module_label}". '
        f'يرجى التواصل مع المسؤول لطلب الصلاحية اللازمة.'
    )


# ===== ديكوريتر للـ Function-Based Views =====

def require_permission(module, action):
    """
    Decorator for function-based API views that enforces granular permissions.
    الديكوريتر يتحقق من أن المستخدم يمتلك صلاحية module_action قبل تنفيذ الدالة.

    Usage:
        @require_permission('sales', 'create')
        def my_view(request):
            ...

    Admin users bypass all permission checks.
    Returns 403 with Arabic error message if permission denied.
    """

    def decorator(view_func):
        @wraps(view_func)
        def _wrapped_view(request, *args, **kwargs):
            user = getattr(request, 'user', None)

            if not user or not user.is_authenticated:
                return Response(
                    {'error': 'يجب تسجيل الدخول للوصول إلى هذا المورد.'},
                    status=status.HTTP_401_UNAUTHORIZED,
                )

            if not user_has_module_permission(user, module, action):
                return Response(
                    {'error': _build_denied_message(module, action)},
                    status=status.HTTP_403_FORBIDDEN,
                )

            return view_func(request, *args, **kwargs)

        return _wrapped_view

    return decorator


# ===== Mixin للـ Class-Based Views =====

class PermissionRequiredMixin:
    """
    Mixin for DRF class-based views that enforces granular permissions.
    ماكسين للتحقق من الصلاحيات المفصّلة في الـ views الكلاسيكية.

    Usage - Single action for all HTTP methods:
        class MyListView(PermissionRequiredMixin, generics.ListAPIView):
            permission_module = 'sales'
            permission_action = 'view'

    Usage - Different action per HTTP method:
        class MyView(PermissionRequiredMixin, generics.ListCreateAPIView):
            permission_module = 'sales'
            permission_action = {
                'get': 'view',
                'post': 'create',
            }

    The mixin:
    - Intercepts get_permissions() to filter out IsAdmin (admin bypass is
      handled internally via user_has_module_permission)
    - Ensures IsAuthenticated is always present for authentication
    - Runs granular module_action check after standard DRF checks
    - Admin users bypass the granular check (handled by user_has_module_permission)
    - Returns 403 with a clear Arabic error message if denied

    WARNING: Do NOT override get_permissions() on view classes that use this
    mixin. If you need custom DRF permission classes, set permission_classes
    as a class attribute instead — the mixin will preserve them while
    filtering out IsAdmin and ensuring IsAuthenticated.
    """

    permission_module = None
    permission_action = None

    def get_permission_module(self):
        """Return the module name for the permission check."""
        if self.permission_module is None:
            raise NotImplementedError(
                'PermissionRequiredMixin requires `permission_module` to be set. '
                'Example: permission_module = "sales"'
            )
        return self.permission_module

    def _resolve_action(self, request):
        """
        Resolve the permission action based on the HTTP method.
        Supports both string and dict {method: action} formats.
        """
        action = self.permission_action
        if action is None:
            return None
        if isinstance(action, dict):
            return action.get(request.method.lower())
        return action

    def get_permissions(self):
        """
        Override DRF's get_permissions to sanitize the permission list.

        This ensures:
        1. IsAdmin (from users.permissions) is NEVER in the list — the mixin
           handles admin bypass internally via user_has_module_permission.
           IsAdmin in get_permissions() would block non-admin users BEFORE
           the granular permission check runs, defeating RBAC.
        2. IsAuthenticated is ALWAYS present — the mixin relies on
           authentication being verified before the granular check.

        This protects against:
        - permission_classes = [IsAdmin] on the view class
        - Any future developer adding IsAdmin to permission_classes
        """
        permissions = super().get_permissions()

        # Filter out IsAdmin — the mixin handles admin bypass via
        # user_has_module_permission (which checks is_admin/is_staff).
        # Importing here to avoid circular imports at module level.
        from users.permissions import IsAdmin as RiyadaIsAdmin
        filtered = [
            p for p in permissions
            if not isinstance(p, RiyadaIsAdmin)
        ]

        # Ensure IsAuthenticated is always present
        if not any(isinstance(p, IsAuthenticated) for p in filtered):
            filtered.insert(0, IsAuthenticated())

        return filtered

    def check_permissions(self, request):
        """
        Override DRF's check_permissions to add granular permission check.

        This first runs all standard DRF permission classes (IsAuthenticated,
        custom perms, etc.) via super(), then additionally checks the
        module_action permission using the existing user_has_module_permission
        infrastructure with caching and admin bypass.

        Also detects if get_permissions() is overridden on the view class
        itself (which would bypass the mixin's get_permissions() sanitization)
        and logs a warning.
        """
        # Safety check: detect if the view class overrides get_permissions()
        # directly (which would bypass the mixin's IsAdmin filtering).
        # __class__.__dict__ only contains attributes defined directly on
        # the concrete class, not inherited ones.
        view_class = self.__class__
        if 'get_permissions' in view_class.__dict__:
            logger.warning(
                'PermissionRequiredMixin: %s.%s defines get_permissions() '
                'which overrides the mixin\'s sanitization. '
                'Use permission_classes attribute instead. '
                'Granular RBAC may be silently bypassed.',
                view_class.__module__, view_class.__qualname__,
            )

        # Run standard DRF permission checks first
        super().check_permissions(request)

        # Resolve and check granular permission
        module = self.get_permission_module()
        action = self._resolve_action(request)

        if action is None:
            logger.warning(
                f"View {view_class.__name__} has permission_action=None, RBAC disabled"
            )
            return

        if not user_has_module_permission(request.user, module, action):
            self.permission_denied(
                request,
                message=_build_denied_message(module, action),
            )
