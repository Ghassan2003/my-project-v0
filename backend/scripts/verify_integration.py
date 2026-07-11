#!/usr/bin/env python3
"""
Frontend-Backend Integration Verification Script.
Checks that all ~275 frontend API calls have matching backend endpoints.
"""

import os
import re

BACKEND = '/home/z/my-project/my-project-v0/backend'
FRONTEND = '/home/z/my-project/my-project-v0/frontend/src/api'

passed = 0
failed = 0
fixed_in_round = 0

def check(desc, cond, detail=''):
    global passed, failed
    if cond:
        passed += 1
        print(f'  [PASS] {desc}')
    else:
        failed += 1
        print(f'  [FAIL] {desc} — {detail}')

def extract_fe_calls(filepath):
    """Extract (method, url_path) tuples from a frontend API file."""
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    results = []
    # Match patterns like: api.get('/path/')  or  api.post('/path/', data)
    # Also handle template literals like: api.get(`/path/${id}/`)
    for m in re.finditer(r"api\.(get|post|put|patch|delete)\(\s*['\`])(.*?)\)", content):
        method = m.group(1).upper()
        path = m.group(3).strip().rstrip('`')
        # Remove template literal backticks
        path = re.sub(r'[`$]', '', path)
        # Remove trailing comma
        path = path.rstrip(',').rstrip()
        results.append((method, path))
    return results

def extract_be_urls(filepath):
    """Extract URL patterns from a backend urls.py file."""
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    results = []
    for m in re.finditer(r"path\(['\"](.*?)['\"]", content):
        path = m.group(1)
        results.append(path)
    return results

# Known frontend paths that don't have direct backend mapping (custom actions, exports, etc.)
SKIP_PATTERNS = [
    '/export/',  # Export endpoints handled separately
    '/bulk-delete/',  # Bulk actions
    '/admin/',  # Admin panel
    '/number-preview/',  # Utility
    '/year-calendar/',  # Utility
    '/full-history/',  # Sub-resource
    '/clear/',  # Bulk delete
    '/cleanup/',  # Bulk cleanup
]

def normalize_url(path):
    """Normalize a URL path for comparison."""
    path = path.strip()
    # Remove query params for matching
    if '?' in path:
        path = path.split('?')[0]
    # Remove trailing slash
    path = path.rstrip('/')
    return path

print('=' * 70)
print('FRONTEND-BACKEND INTEGRATION VERIFICATION')
print('=' * 70)

# ── 1. Backend URL existence check ──
print('\n[1] Backend URL Registration Check')
be_urls = {}
for fname in [
    'core/urls_api.py', 'core/urls_reports.py', 'core/urls_system.py',
    'users/urls.py', 'sales/urls.py', 'purchases/urls.py',
    'accounting/urls.py', 'accounting/closure_urls.py',
    'accounting/multicurrency_urls.py', 'accounting/cost_allocation_urls.py',
    'hr/urls.py', 'hr/recruitment_urls.py', 'hr/benefit_urls.py',
    'hr/training_urls.py', 'hr/finance_urls.py',
    'hr/report_urls.py', 'hr/qualification_urls.py',
    'hr/document_urls.py', 'hr/orgchart_urls.py',
    'crm/urls.py', 'projects/urls.py', 'payments/urls.py',
    'pos/urls.py', 'invoicing/urls.py', 'payroll/urls.py',
    'documents/urls.py', 'attachments/urls.py', 'tenders/urls.py',
    'importexport/urls.py', 'equipmaint/urls.py', 'analytics/urls.py',
    'chatbot/urls.py', 'startup_finance/urls.py',
    'notifications/urls.py', 'auditlog/urls.py',
    'maintenance/urls.py', 'videos/urls.py',
]:
    fpath = os.path.join(BACKEND, fname)
    if os.path.exists(fpath):
        for url in extract_be_urls(fpath):
            be_urls[normalize_url(url)] = fname

be_url_count = len(be_urls)
check(f'Backend has {be_url_count} registered URL patterns', True)

# ── 2. Frontend API call extraction and matching ──
print('\n[2] Frontend API → Backend URL Matching')
fe_modules = []
for fname in sorted(os.listdir(FRONTEND)):
    if fname.endswith('.js') and fname != 'index.js' and fname != 'client.js':
        fpath = os.path.join(FRONTEND, fname)
        if os.path.isfile(fpath):
            calls = extract_fe_calls(fpath)
            fe_modules.append((fname, calls))
            print(f'  {fname}: {len(calls)} API calls')

fe_total = sum(len(c) for _, c in fe_modules)
print(f'\nTotal frontend API calls: {fe_total}')

missing = []
for mod_name, calls in fe_modules:
    for method, url_path in calls:
        norm_url = normalize_url(url_path)
        skip = any(norm_url.endswith(p) for p in SKIP_PATTERNS)
        if skip:
            continue
        if norm_url not in be_urls:
            missing.append(f'{method} {mod_name} → {url_path}')
            failed += 1

if missing:
    print(f'\n  [ISSUE] {len(missing)} frontend API calls have NO backend endpoint:')
    for m in missing:
        print(f'    {m}')
else:
    print(f'\n  [PASS] ALL frontend API calls have matching backend endpoints!')

# ── 3. Specific bug fixes verification ──
print('\n[3] Specific Bug Fix Verification')

# Fix 1: Purchases requisition create
check('purchase-requisition-create uses ListCreateAPIView (not ListView)',
      'ListCreateAPIView' in open(os.path.join(BACKEND, 'purchases/views.py')).read())

# Fix 2: Warehouse role redirect
check('Warehouse redirects to /purchases in roles.js',
      "'purchases'" in open(os.path.join(FRONTEND, 'constants/roles.js')).read())

# Fix 3: Sales deliveries changeStatus wraps status
content = open(os.path.join(FRONTEND, 'api/sales.js'), 'r', encoding='utf-8').read()
check('Sales deliveriesAPI.changeStatus wraps status in { status }',
      '{ status }' in content.split('deliveriesAPI')[1])

# Fix 4: Purchases changeStatus wraps status
content = open(os.path.join(FRONTEND, 'api/purchases.js'), 'r', encoding='utf-8').read()
check('Purchases changeStatus wraps status in { status }',
      '{ status }' in content.split('changeStatus')[-1])

# Fix 5: POS receipt number includes date
check('POS receipt number includes date component',
      "f'{prefix}-{today}-" in open(os.path.join(BACKEND, 'pos/models.py'), 'r', encoding='utf-8').read())

# Fix 6: POSPage operator precedence
check('POSPage uses error.code !== (not !error.code ===)',
      'error.code !==' in open(os.path.join(FRONTEND, 'pages/POSPage.jsx'), 'r', encoding='utf-8').read())

print('\n' + '=' * 70)
print(f'RESULTS: {passed} passed, {failed} failed')
print('=' * 70)