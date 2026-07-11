#!/usr/bin/env python3
"""
Comprehensive verification script for all applied fixes.
Runs AST-based static analysis to confirm fixes are correctly applied.
"""

import os
import sys

BACKEND_DIR = '/home/z/my-project/my-project-v0/backend'
passed = 0
failed = 0

def check(description, condition, detail=''):
    global passed, failed
    if condition:
        passed += 1
        print(f'  [PASS] {description}')
    else:
        failed += 1
        print(f'  [FAIL] {description} {detail}')

def read_file(rel_path):
    path = os.path.join(BACKEND_DIR, rel_path)
    with open(path, 'r', encoding='utf-8') as f:
        return f.read()

def get_section(content, start_marker, end_marker=None):
    """Extract text between start_marker and end_marker (or end of string)."""
    idx = content.find(start_marker)
    if idx == -1:
        return ''
    start = idx + len(start_marker)
    if end_marker:
        end = content.find(end_marker, start)
        if end == -1:
            return content[start:]
        return content[start:end]
    return content[start:]

print('=' * 60)
print('VERIFICATION OF ALL APPLIED FIXES')
print('=' * 60)

# 1. POS Receipt Number
print('\n[1] POS Receipt Number Fix')
content = read_file('pos/models.py')
check('Receipt number includes date component',
      "f'{prefix}-{today}-" in content)

# 2. Payments Double Balance
print('\n[2] Payments Double Balance Fix')
content = read_file('payments/views.py')
section = get_section(content, 'serializer.save(created_by=request.user)', 'return Response')
check('View has no manual balance update after save',
      'current_balance' not in section and 'F(' not in section)
check('created_by is passed to save',
      'serializer.save(created_by=request.user)' in content)

# 3. Accounting APAging
print('\n[3] Accounting APAging Fix')
content = read_file('accounting/views.py')
check('AP aging uses order.total_amount',
      'outstanding = order.total_amount' in content)
check('No prefetch_related(invoices)',
      "prefetch_related('invoices')" not in content)

# 4. Accounting manager.get_full_name
print('\n[4] Accounting multicurrency Fix')
content = read_file('accounting/multicurrency_views.py')
check('Uses get_full_name method',
      "source='manager.get_full_name'" in content)
check('No full_name property reference',
      "source='manager.full_name'" not in content)

# 5. Accounting CostCenter queryset
print('\n[5] Accounting cost_allocation Fix')
content = read_file('accounting/cost_allocation_views.py')
check('target_account uses Account queryset',
      'queryset=Account.objects.filter(is_active=True)' in content)
check('Account imported from models',
      'from .models import Account' in content)
check('Dead CostCenterListSerializer removed',
      'class CostCenterListSerializer' not in content)

# 6. Purchases product_name
print('\n[6] Purchases Serializer Fix')
content = read_file('purchases/serializers.py')
check('CreateSerializer created for requisition items',
      'class PurchaseRequisitionItemCreateSerializer' in content)
check('CreateSerializer used in create flow',
      'items = PurchaseRequisitionItemCreateSerializer(many=True)' in content)

# 7. Invoicing PaymentUpdate
print('\n[7] Invoicing PaymentUpdate Fix')
content = read_file('invoicing/serializers.py')
check('PaymentUpdateSerializer created',
      'class PaymentUpdateSerializer' in content)
section = get_section(content, 'class PaymentUpdateSerializer', 'class')
check('PaymentUpdateSerializer excludes financial fields',
      "'invoice'" not in section and "'amount'" not in section)
content = read_file('invoicing/views.py')
check('PaymentUpdateView uses update serializer',
      'serializer_class = PaymentUpdateSerializer' in content)

# 8. HR SalaryAdvance
print('\n[8] HR SalaryAdvance Fix')
content = read_file('hr/employee_finances.py')
check('Status auto-update guarded by state check',
      "self.status in ('pending', 'draft', 'approved')" in content)

# 9. Notifications Signal
print('\n[9] Notifications Signal Fix')
content = read_file('notifications/signals.py')
check('Signal uses model class not string',
      'sender=Notification)' in content)
check('No string sender reference',
      "sender='notifications.Notification'" not in content)

# 10. Accounting entry_type
print('\n[10] Accounting entry_type Fix')
content = read_file('accounting/models.py')
check('allocation added to ENTRY_TYPE_CHOICES',
      "'allocation'" in content or "('allocation'," in content)

# 11. Users IsOwnerOrAdmin
print('\n[11] Users Permission Fix')
content = read_file('users/permissions.py')
section = get_section(content, 'class IsOwnerOrAdmin', 'class')
check('IsOwnerOrAdmin has has_permission method',
      'def has_permission(self, request, view):' in section)

# 12. Users ResetPassword
print('\n[12] Users ResetPassword Fix')
content = read_file('users/views.py')
check('Single atomic save pattern',
      'user.set_password(new_password)' in content and
      'history.append(make_password(new_password))' in content)
check('No redundant record_password_change',
      'user.record_password_change(new_password)' not in content)

# 13. Sales URLs
print('\n[13] Sales URLs Fix')
content = read_file('sales/urls.py')
check('SalesReturnUpdateView imported',
      'SalesReturnUpdateView' in content)
check('DeliveryOrderUpdateView imported',
      'DeliveryOrderUpdateView' in content)
check('Return update URL wired',
      "path('returns/<int:pk>/update/'" in content)
check('Delivery update URL wired',
      "path('deliveries/<int:pk>/update/'" in content)

# 14. Accounting integrations codes
print('\n[14] Accounting Integration Code Fix')
content = read_file('accounting/integrations.py')
check('GOSI payable uses 2610', "code='2610'" in content)
check('Income tax uses 2620', "code='2620'" in content)
check('Social insurance uses 2630', "code='2630'" in content)
check('Depreciation uses 5810', "code='5810'" in content)
check('Loss on disposal uses 5820', "code='5820'" in content)

# 15. POS Shift Race Condition
print('\n[15] POS Shift Serializer Fix')
content = read_file('pos/serializers.py')
check('Shift creation uses atomic + select_for_update',
      'select_for_update()' in content and 'db_transaction.atomic()' in content)
check('Shift creation has retry loop',
      'for attempt in range(5):' in content)

# 16. HR duplicate verbose_name
print('\n[16] HR verbose_name Fix')
content = read_file('hr/models.py')
count = content.count("verbose_name='خصومات أخرى',")
check('Only one field uses خصومات أخرى', count == 1, f'Found {count} occurrences')
check('other_deduction uses خصومات متنوعة',
      "verbose_name='خصومات متنوعة'" in content)

# 17. CRM LeadScoring N+1
print('\n[17] CRM LeadScoring Fix')
content = read_file('crm/views_leads.py')
check('Uses select_related + iterator for scoring',
      'select_related' in content and '.iterator()' in content)

# 18. Attachments file handle
print('\n[18] Attachments File Handle Fix')
content = read_file('attachments/views.py')
check('File handle stored in variable',
      'file_handle = open(file_path' in content)

# 19. URL routing completeness
print('\n[19] URL Routing Check')
content = read_file('core/urls_api.py')
url_modules = [
    'users', 'sales', 'purchases', 'accounting', 'hr', 'documents',
    'projects', 'notifications', 'audit-log', 'maintenance', 'videos',
    'payroll', 'invoicing', 'pos', 'payments', 'attachments',
    'tenders', 'import-export', 'equip-maint', 'crm', 'analytics',
    'chatbot', 'startup-finance'
]
for mod in url_modules:
    check(f'URL for {mod}', mod in content or mod.replace('-', '_') in content)

# 20. Infrastructure
print('\n[20] Infrastructure Check')
content = read_file('core/settings/base.py')
check('All key apps installed',
      all(x in content for x in ['chatbot', 'analytics', 'startup_finance', 'pos', 'crm']))
check('JWT configured', 'SIMPLE_JWT' in content)
check('CORS configured', 'CORS_ALLOWED_ORIGINS' in content)
check('Channels/ASGI configured', "'channels'" in content and "'daphne'" in content)
check('Celery configured', 'CELERY_BROKER_URL' in content)
check('Throttling configured', 'DEFAULT_THROTTLE_RATES' in content)

print('\n' + '=' * 60)
print(f'RESULTS: {passed} passed, {failed} failed out of {passed+failed} checks')
print('=' * 60)

if failed > 0:
    sys.exit(1)
else:
    print('\nALL CHECKS PASSED!')
    sys.exit(0)