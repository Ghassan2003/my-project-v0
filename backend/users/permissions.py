"""
Custom permissions for role-based and granular access control.
يشمل نظام صلاحيات مفصّل مع تخزين مؤقت للتحقق من الأذونات.

Cache invalidation uses a version-based pattern:
- Each role has a version counter in cache (role_perms_version_{role})
- Each user has a version counter in cache (user_perms_version_{user_id})
- Permission check results are cached with the version in the key
- On invalidation, only the version is bumped (O(1)), making all
  old entries stale without iterating or deleting them.
"""

import logging

from django.core.cache import cache
from rest_framework.permissions import BasePermission
from .models import Permission, RolePermission

logger = logging.getLogger(__name__)

# Cache TTL for permission check results (5 minutes)
_PERM_CACHE_TTL = 300


# ===== Version-based cache helpers =====

def _role_version_key(role):
    return f'role_perms_version_{role}'


def _user_version_key(user_id):
    return f'user_perms_version_{user_id}'


def _get_permissions_version(role, user_id):
    """Get the current permission version for a user.

    Combines the role-level version (shared by all users of that role)
    with a user-level version (for per-user overrides like admin).
    Returns an integer.
    """
    rv = cache.get(_role_version_key(role)) or 0
    uv = cache.get(_user_version_key(user_id)) or 0
    # Combine into a single version by making user version the higher bits
    # This avoids collision when only one changes.
    return uv * 100000 + rv


def _get_permission_cache_key(user_id, permission_code, version):
    """Generate a versioned cache key for a specific permission check."""
    return f'up_{user_id}_{version}_{permission_code}'


def _get_role_perms_cache_key(role, version):
    """Generate a versioned cache key for all permissions of a role."""
    return f'rp_{role}_{version}'


def _get_all_admin_perms_cache_key(version):
    """Generate a versioned cache key for the admin all-permissions list."""
    return f'ap_{version}'


def _invalidate_user_perms(user):
    """Invalidate a single user's permission cache (O(1)).

    Bumps the user's version counter. All previously cached permission
    results for this user become stale because their cache keys contain
    the old version number.
    """
    if not user or not hasattr(user, 'id'):
        return
    key = _user_version_key(user.id)
    try:
        current = cache.get(key) or 0
        cache.set(key, current + 1, timeout=_PERM_CACHE_TTL * 2)
    except Exception:
        logger.warning('Failed to bump user perms version for user %s', user.id, exc_info=True)


def invalidate_user_permission_cache(user):
    """Invalidate all permission cache entries for a user (O(1))."""
    _invalidate_user_perms(user)


def invalidate_role_permission_cache(role):
    """Invalidate all permission cache entries for a role (O(1)).

    Bumps the role's version counter. All users with this role will
    get fresh results on their next permission check — no per-user
    iteration or cache key deletion needed.
    """
    if not role:
        return
    key = _role_version_key(role)
    try:
        current = cache.get(key) or 0
        cache.set(key, current + 1, timeout=_PERM_CACHE_TTL * 2)
    except Exception:
        logger.warning('Failed to bump role perms version for role %s', role, exc_info=True)


class IsOwner(BasePermission):
    """Only the resource owner (self) can access."""

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        return request.user == obj


class IsHRManager(BasePermission):
    """Only HR staff (not admin) can access."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return request.user.role == 'hr'


class IsAdmin(BasePermission):
    """Only admin users can access."""

    def has_permission(self, request, view):
        return request.user and request.user.is_authenticated and request.user.role == 'admin'


class IsWarehouseOrAdmin(BasePermission):
    """Only warehouse staff or admin can access."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return request.user.role in ('admin', 'warehouse')


class IsSalesOrAdmin(BasePermission):
    """Only sales staff or admin can access."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return request.user.role in ('admin', 'sales')


class IsAccountantOrAdmin(BasePermission):
    """Only accountant or admin can access."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return request.user.role in ('admin', 'accountant')


class IsOwnerOrAdmin(BasePermission):
    """Users can only modify their own profile, unless they are admin."""

    def has_permission(self, request, view):
        return request.user and request.user.is_authenticated

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        return request.user.role == 'admin' or request.user == obj


class IsHROrAdmin(BasePermission):
    """Only HR staff or admin can access."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return request.user.role in ('admin', 'hr')


class IsPurchasingOrAdmin(BasePermission):
    """Only purchasing staff, warehouse, or admin can access."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return request.user.role in ('admin', 'purchasing', 'warehouse')


class IsProjectManagerOrAdmin(BasePermission):
    """Only project managers or admin can access."""

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return request.user.role in ('admin', 'project_manager')


class IsOwnerOrAdminOrManager(BasePermission):
    """Object-level: owner, admin, or assigned manager can access."""

    def has_object_permission(self, request, view, obj):
        if not request.user or not request.user.is_authenticated:
            return False
        if request.user.role == 'admin':
            return True
        if hasattr(obj, 'manager') and obj.manager == request.user:
            return True
        if hasattr(obj, 'assigned_to') and obj.assigned_to == request.user:
            return True
        if hasattr(obj, 'created_by') and obj.created_by == request.user:
            return True
        return False


class HasModulePermission(BasePermission):
    """
    Granular permission checker.
    Checks if the user's role has a specific module/action permission.
    Admin users always have all permissions.
    """

    def __init__(self, module, action):
        self.module = module
        self.action = action
        self.permission_code = f'{module}_{action}'

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        return user_has_permission(request.user, self.permission_code)


def user_has_permission(user, permission_code):
    """Check if a user has a specific permission (with versioned cache)."""
    if not user or not user.is_authenticated:
        return False
    if user.role == 'admin':
        return True

    version = _get_permissions_version(user.role, user.id)
    cache_key = _get_permission_cache_key(user.id, permission_code, version)
    result = cache.get(cache_key)
    if result is not None:
        return result

    result = RolePermission.objects.filter(
        role=user.role,
        permission__code=permission_code,
    ).exists()

    cache.set(cache_key, result, timeout=_PERM_CACHE_TTL)
    return result


def user_has_module_permission(user, module, action):
    """Check if a user has permission for a specific module/action."""
    return user_has_permission(user, f'{module}_{action}')


def get_user_permissions(user):
    """Get all permission codes for a user (with versioned cache)."""
    if not user or not user.is_authenticated:
        return []
    if user.role == 'admin':
        version = _get_permissions_version(user.role, user.id)
        cache_key = _get_all_admin_perms_cache_key(version)
        result = cache.get(cache_key)
        if result is None:
            result = list(Permission.objects.values_list('code', flat=True))
            cache.set(cache_key, result, timeout=_PERM_CACHE_TTL)
        return result

    version = _get_permissions_version(user.role, user.id)
    cache_key = _get_role_perms_cache_key(user.role, version)
    result = cache.get(cache_key)
    if result is not None:
        return result

    result = list(
        RolePermission.objects.filter(role=user.role)
        .values_list('permission__code', flat=True)
    )

    cache.set(cache_key, result, timeout=_PERM_CACHE_TTL)
    return result
