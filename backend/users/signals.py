"""
إشارات Django لتخزين مؤقت للصلاحيات.
يتم استدعاؤها تلقائياً عند إنشاء أو تعديل أو حذف صلاحيات الأدوار.
"""

from django.db.models.signals import post_save, post_delete
from django.dispatch import receiver


@receiver(post_save, sender='users.RolePermission')
@receiver(post_delete, sender='users.RolePermission')
def invalidate_role_permission_cache(sender, instance, **kwargs):
    """
    مسح التخزين المؤقت للصلاحيات عند تغيير صلاحيات أي دور.
    يشمل ذلك مسح كاش الدور وكاش جميع المستخدمين المنتمين لهذا الدور.
    """
    from users.permissions import invalidate_role_permission_cache
    invalidate_role_permission_cache(instance.role)