"""
RIADAH ERP — Comprehensive Seed Data Generator
Fills data gaps for ML model training across all 24 modules.
Run: DJANGO_SECRET_KEY=train python manage.py shell < seed_data.py
"""

import os, sys, random
from decimal import Decimal
from datetime import date, timedelta, time as dtime
from collections import defaultdict

os.environ['DJANGO_SECRET_MODULE'] = 'core.settings.dev'

import django
django.setup()

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Q

User = get_user_model()

random.seed(42)

# ── References to existing data ─────────────────────────────────────
users = list(User.objects.all())
if not users:
    print("ERROR: No users found!")
    sys.exit(1)

admin_user = users[0]
print(f"Found {len(users)} users, admin: {admin_user.username}")

from sales.models import Product, Customer, SalesOrder, SalesOrderItem
from purchases.models import Supplier, PurchaseOrder, PurchaseOrderItem, PurchaseRequisition, PurchaseRequisitionItem
from accounting.models import Account, JournalEntry, Transaction
from invoicing.models import Invoice, InvoiceItem, Payment
from payments.models import PaymentAccount, FinancialTransaction
from hr.models import Department, Employee, Attendance, LeaveRequest, LeaveBalance, Payslip
from crm.models import Company, Contact, Lead, LeadActivity, SLAPolicy, Ticket, TicketComment, Quotation, QuotationItem, Campaign
from users.models import Permission, RolePermission
from pos.models import POSSale, POSShift
from projects.models import Project, ProjectTask
from startup_finance.models import StartupProfile, FinancialEntry

# ── Counters before seeding ─────────────────────────────────────────
def count_all():
    return {
        'users_permissions': Permission.objects.count(),
        'role_permissions': RolePermission.objects.count(),
        'products': Product.objects.count(),
        'sales_order_items': SalesOrderItem.objects.count(),
        'purchase_orders': PurchaseOrder.objects.count(),
        'purchase_invoices': Invoice.objects.filter(invoice_type='purchase').count(),
        'purchase_payments': Payment.objects.filter(invoice__invoice_type='purchase').count(),
        'crm_companies': Company.objects.count(),
        'crm_tickets': Ticket.objects.count(),
        'crm_quotations': Quotation.objects.count(),
        'leave_requests': LeaveRequest.objects.count(),
        'pos_sales': POSSale.objects.count(),
        'financial_entries': FinancialEntry.objects.count(),
    }

before = count_all()
print(f"\n{'='*50}")
print(f"  BEFORE SEEDING:")
for k, v in before.items():
    print(f"    {k}: {v}")

# ═══════════════════════════════════════════════════════════════════
# 1. USERS PERMISSIONS & ROLE PERMISSIONS
# ═══════════════════════════════════════════════════════════════════
print("\n[1/9] Creating Permissions & RolePermissions...")

MODULES = [
    'dashboard', 'sales', 'purchases', 'accounting', 'hr', 'documents',
    'projects', 'notifications', 'auditlog', 'users', 'reports', 'backup',
    'permissions', 'pos', 'invoicing', 'payroll', 'payments', 'videos',
    'tenders', 'importexport', 'equipmaint', 'analytics', 'chatbot',
    'startup_finance', 'warehouse', 'crm'
]
ACTIONS = ['view', 'create', 'edit', 'delete', 'export', 'approve', 'manage']

perm_count = 0
for module in MODULES:
    for action in ACTIONS:
        code = f"{module}_{action}"
        p, created = Permission.objects.get_or_create(
            module=module,
            action=action,
            defaults={'code': code, 'description': f'{action} {module}'}
        )
        if created:
            perm_count += 1

print(f"  Created {perm_count} permissions")

# Role permissions — admin gets everything
roles = ['admin', 'sales', 'accountant', 'hr', 'purchasing', 'warehouse', 'project_manager']
role_perms_map = {
    'admin': MODULES,  # all modules
    'sales': ['dashboard', 'sales', 'customers', 'invoicing', 'pos', 'crm', 'reports', 'analytics'],
    'accountant': ['dashboard', 'accounting', 'invoicing', 'payments', 'payroll', 'reports', 'analytics'],
    'hr': ['dashboard', 'hr', 'payroll', 'reports', 'documents'],
    'purchasing': ['dashboard', 'purchases', 'tenders', 'importexport', 'warehouse', 'reports'],
    'warehouse': ['dashboard', 'purchases', 'warehouse', 'inventory', 'reports'],
    'project_manager': ['dashboard', 'projects', 'documents', 'reports', 'analytics'],
}

rp_count = 0
all_perms = {p.code: p for p in Permission.objects.all()}
for role, modules in role_perms_map.items():
    for module in modules:
        for action in ACTIONS:
            code = f"{module}_{action}"
            if code in all_perms:
                rp, created = RolePermission.objects.get_or_create(
                    role=role,
                    permission=all_perms[code]
                )
                if created:
                    rp_count += 1

print(f"  Created {rp_count} role permissions")

# ═══════════════════════════════════════════════════════════════════
# 2. MORE PRODUCTS + ORDER ITEMS (for demand forecast)
# ═══════════════════════════════════════════════════════════════════
print("\n[2/9] Adding products and order items...")

new_products = [
    ('سماعات لوجيتك G Pro X', 'earbuds', 'goods', Decimal('349.00'), 'piece'),
    ('ماوس لاسلكي MX Master 3', 'mouse-mx3', 'goods', Decimal('399.00'), 'piece'),
    ('كيبورد ميكانيكي ريدراك', 'keyboard-rd', 'goods', Decimal('549.00'), 'piece'),
    ('شاشة Dell 24 بوصة', 'dell-monitor-24', 'goods', Decimal('1199.00'), 'piece'),
    ('طابعة كانون PIXMA', 'canon-pixma', 'goods', Decimal('799.00'), 'piece'),
    ('كابل HDMI 2m', 'hdmi-cable', 'goods', Decimal('45.00'), 'piece'),
    ('ماوس باد إكسترا لارج', 'mousepad-xl', 'goods', Decimal('89.00'), 'piece'),
    ('هارد ديسك خارجي 2TB', 'hdd-2tb', 'goods', Decimal('279.00'), 'piece'),
    ('ميموري كارد 128GB', 'sdcard-128', 'goods', Decimal('69.00'), 'piece'),
    ('كاميرا ويب لوجيتك C920', 'webcam-c920', 'goods', Decimal('599.00'), 'piece'),
    ('سبيكر JBL GO 3', 'jbl-go3', 'goods', Decimal('189.00'), 'piece'),
    ('شاحن لاب توب عالمي', 'universal-charger', 'goods', Decimal('149.00'), 'piece'),
    ('حبر طابعة HP أسود', 'hp-ink-black', 'goods', Decimal('179.00'), 'piece'),
    ('ورق طباعة A4 رزمة', 'a4-paper', 'goods', Decimal('29.00'), 'piece'),
    ('ماك بوك إير M3', 'macbook-air-m3', 'goods', Decimal('4999.00'), 'piece'),
]

products = list(Product.objects.all())
product_map = {p.name: p for p in products}

for name, sku, cat, price, unit in new_products:
    if name not in product_map:
        p = Product.objects.create(name=name, sku=sku, category=cat, unit_price=price, unit=unit, is_active=True)
        product_map[name] = p
        products.append(p)

print(f"  Total products now: {Product.objects.count()}")

# Add order items for all products across existing orders
# Get confirmed/delivered orders
active_orders = list(SalesOrder.objects.filter(status__in=['confirmed', 'delivered']).order_by('order_date'))
customers = list(Customer.objects.all())

if active_orders:
    # Distribute products across orders — ensure each product has items spanning many weeks
    existing_items_count = SalesOrderItem.objects.count()
    
    # For each product, add items to random orders
    for product in products:
        # Skip products that already have enough items
        current_count = SalesOrderItem.objects.filter(product_name=product.name).count()
        if current_count >= 50:
            continue
        
        # Need at least 50 items per product for demand forecast
        needed = 50 - current_count
        # Pick random orders
        sample_orders = random.sample(active_orders, min(needed, len(active_orders)))
        
        for order in sample_orders:
            qty = random.randint(1, 10)
            try:
                SalesOrderItem.objects.create(
                    order=order,
                    product_name=product.name,
                    quantity=qty,
                    unit_price=product.unit_price,
                    subtotal=product.unit_price * qty,
                )
            except Exception:
                pass  # unique_together violation
    
    print(f"  SalesOrderItems: {existing_items_count} → {SalesOrderItem.objects.count()}")

# ═══════════════════════════════════════════════════════════════════
# 3. PURCHASE INVOICES + PAYMENTS (for cashflow outflow)
# ═══════════════════════════════════════════════════════════════════
print("\n[3/9] Adding purchase invoices & payments...")

suppliers = list(Supplier.objects.all())
purchase_accounts = Account.objects.filter(account_type__in=['asset', 'expense']).first()
expense_accounts = list(Account.objects.filter(account_type='expense')[:5])

if suppliers and purchase_accounts:
    # Create purchase invoices
    inv_month = date(2025, 6, 1)
    pi_count = 0
    pay_count = 0
    
    while inv_month <= date(2026, 6, 30):
        # 3-6 purchase invoices per month
        num_invoices = random.randint(3, 6)
        for _ in range(num_invoices):
            supplier = random.choice(suppliers)
            inv_date = inv_month + timedelta(days=random.randint(0, 25))
            due_date = inv_date + timedelta(days=random.choice([15, 30, 45, 60]))
            subtotal = Decimal(random.uniform(5000, 80000)).quantize(Decimal('0.01'))
            vat = (subtotal * Decimal('0.15')).quantize(Decimal('0.01'))
            total = subtotal + vat
            
            inv_num = f"PI-{inv_date.strftime('%Y%m%d')}-{random.randint(1000,9999)}"
            if Invoice.objects.filter(invoice_number=inv_num).exists():
                continue
            
            # Determine payment status based on due date vs today
            payment_status = 'paid'
            if due_date > date(2026, 7, 5):
                payment_status = random.choice(['unpaid', 'partially_paid'])
            elif due_date < date(2026, 6, 1):
                payment_status = random.choices(['paid', 'overdue'], weights=[0.7, 0.3])[0]
            
            paid = Decimal('0')
            if payment_status == 'paid':
                paid = total
            elif payment_status == 'partially_paid':
                paid = (total * Decimal(random.uniform(0.2, 0.7))).quantize(Decimal('0.01'))
            elif payment_status == 'overdue':
                paid = Decimal('0')
            
            invoice = Invoice.objects.create(
                invoice_number=inv_num,
                invoice_type='purchase',
                supplier=supplier,
                issue_date=inv_date,
                due_date=due_date,
                subtotal=subtotal,
                vat_rate=Decimal('15.00'),
                vat_amount=vat,
                total_after_discount=subtotal,
                total_amount=total,
                payment_status=payment_status,
                paid_amount=paid,
                status='accepted' if payment_status != 'unpaid' else 'sent',
                created_by=admin_user,
                company_tax_number='300012345600003',
            )
            pi_count += 1
            
            # Add invoice items
            num_items = random.randint(1, 3)
            item_subtotal = Decimal('0')
            for i in range(num_items):
                item_name = f'مواد خام {random.choice(["أ", "ب", "ج", "د"])}-{random.randint(1,99)}'
                qty = Decimal(random.randint(10, 500))
                unit_p = (subtotal / Decimal(num_items) / qty).quantize(Decimal('0.01'))
                item_sub = (qty * unit_p).quantize(Decimal('0.01'))
                item_subtotal += item_sub
                InvoiceItem.objects.create(
                    invoice=invoice,
                    product_name=item_name,
                    description=f'شراء {item_name}',
                    quantity=qty,
                    unit_price=unit_p,
                    vat_rate=Decimal('15.00'),
                )
            
            # Create payment for paid/partially paid invoices
            if payment_status in ['paid', 'partially_paid']:
                pay_date = inv_date + timedelta(days=random.randint(1, 30))
                Payment.objects.create(
                    invoice=invoice,
                    amount=paid,
                    payment_method=random.choice(['bank_transfer', 'cash']),
                    payment_date=pay_date,
                    reference_number=f"PP-{pay_date.strftime('%Y%m%d')}-{random.randint(1000,9999)}",
                    bank_name='البنك الأهلي',
                    created_by=admin_user,
                )
                pay_count += 1
        
        inv_month = (inv_month.replace(day=1) + timedelta(days=32)).replace(day=1)
    
    print(f"  Created {pi_count} purchase invoices, {pay_count} purchase payments")

# ═══════════════════════════════════════════════════════════════════
# 4. MORE PURCHASE ORDERS (for supplier evaluation)
# ═══════════════════════════════════════════════════════════════════
print("\n[4/9] Adding purchase orders...")

if suppliers:
    po_count = 0
    poi_count = 0
    po_month = date(2025, 6, 1)
    
    while po_month <= date(2026, 6, 30):
        # 4-8 POs per month
        for _ in range(random.randint(4, 8)):
            supplier = random.choice(suppliers)
            po_date = po_month + timedelta(days=random.randint(0, 25))
            exp_date = po_date + timedelta(days=random.choice([7, 14, 21, 30]))
            
            po_num = f"PO-{po_date.strftime('%Y%m%d')}-{random.randint(1000,9999)}"
            if PurchaseOrder.objects.filter(order_number=po_num).exists():
                continue
            
            status = random.choices(
                ['confirmed', 'received', 'partial'],
                weights=[0.3, 0.5, 0.2]
            )[0]
            
            po = PurchaseOrder.objects.create(
                order_number=po_num,
                supplier=supplier,
                status=status,
                order_date=po_date,
                expected_date=exp_date,
                total_amount=Decimal('0'),
                notes='طلب شراء تجريبي',
                created_by=random.choice(users),
            )
            
            # Add items
            num_items = random.randint(1, 5)
            total = Decimal('0')
            for _ in range(num_items):
                pname = f'صنف {random.choice(["أ", "ب", "ج", "د", "هـ"])}-{random.randint(1,999)}'
                qty = random.randint(10, 200)
                price = Decimal(random.uniform(50, 5000)).quantize(Decimal('0.01'))
                subtotal = price * qty
                recv = qty if status == 'received' else random.randint(0, qty)
                
                PurchaseOrderItem.objects.create(
                    order=po,
                    product_name=pname,
                    quantity=qty,
                    unit_price=price,
                    subtotal=subtotal,
                    received_quantity=recv,
                )
                total += subtotal
                poi_count += 1
            
            po.total_amount = total
            po.save(update_fields=['total_amount'])
            po_count += 1
        
        po_month = (po_month.replace(day=1) + timedelta(days=32)).replace(day=1)
    
    print(f"  Created {po_count} purchase orders, {poi_count} items")

# ═══════════════════════════════════════════════════════════════════
# 5. CRM: COMPANIES, TICKETS, QUOTATIONS
# ═══════════════════════════════════════════════════════════════════
print("\n[5/9] Adding CRM data...")

# Companies
company_names = [
    ('شركة التقنية المتقدمة', 'Advanced Tech Co.', 'تقنية المعلومات', 'customer'),
    ('مؤسسة النجاح التجارية', 'Success Trading Est.', 'تجارة عامة', 'customer'),
    ('شركة البناء الحديث', 'Modern Building Co.', 'بناء وتشييد', 'customer'),
    ('مجموعة الخليج للاستشارات', 'Gulf Consulting Group', 'استشارات', 'partner'),
    ('شركة الطاقة المتجددة', 'Renewable Energy Co.', 'طاقة', 'customer'),
    ('مؤسسة الأمان للأمن', 'Al-Aman Security', 'أمن وحماية', 'vendor'),
    ('شركة البيانات السحابية', 'Cloud Data Co.', 'تقنية المعلومات', 'customer'),
    ('مجموعة الرياض للاستثمار', 'Riyadh Investment Group', 'استثمار', 'partner'),
    ('شركة اللوجستيات السريعة', 'Fast Logistics Co.', 'نقل ولوجستيات', 'vendor'),
    ('مؤسسة الإبداع الرقمي', 'Digital Creativity Est.', 'تسويق رقمي', 'customer'),
    ('شركة الصناعات الذكية', 'Smart Industries Co.', 'تصنيع', 'customer'),
    ('مجموعة الخليج للتدريب', 'Gulf Training Group', 'تدريب وتطوير', 'partner'),
]

companies_created = 0
for name, name_en, industry, ctype in company_names:
    c, created = Company.objects.get_or_create(
        name=name,
        defaults={
            'name_en': name_en,
            'industry': industry,
            'website': f'https://{name_en.lower().replace(" ", "").replace(".","")}.com',
            'phone': f'05{random.randint(10000000, 99999999)}',
            'email': f'info@{name_en.lower().replace(" ", "").replace(".","")}.com',
            'address': f'الرياض، حي العليا، شارع {random.choice(["الملك فهد", "العليا", "تحت الربوة", "أبو بكر الصديق"])}',
            'city': 'الرياض',
            'country': 'السعودية',
            'company_type': ctype,
            'annual_revenue': Decimal(random.uniform(500000, 50000000)).quantize(Decimal('0.01')),
            'employee_count': random.randint(10, 500),
            'assigned_to': random.choice(users),
        }
    )
    if created:
        companies_created += 1

print(f"  Created {companies_created} companies")

# SLA Policies
sla_policies = [
    ('SLA منخفض', 'low', 60*24, 60*72),      # 24h response, 72h resolution
    ('SLA متوسط', 'medium', 60*4, 60*24),     # 4h response, 24h resolution
    ('SLA مرتفع', 'high', 60, 60*8),           # 1h response, 8h resolution
    ('SLA حرج', 'critical', 15, 60*2),         # 15min response, 2h resolution
]
for name, priority, resp, resol in sla_policies:
    SLAPolicy.objects.get_or_create(
        name=name,
        defaults={'priority': priority, 'first_response_time': resp, 'resolution_time': resol}
    )

# Contacts
contacts = list(Contact.objects.all())
companies_list = list(Company.objects.all())
first_names = ['أحمد', 'محمد', 'عبدالله', 'سعود', 'فهد', 'خالد', 'ناصر', 'عمر', 'يوسف', 'إبراهيم',
               'سارة', 'نورة', 'فاطمة', 'هند', 'ريم', 'لمياء', 'مريم', 'عائشة', 'دلال', 'منيرة']
last_names = ['العتيبي', 'الشمري', 'القحطاني', 'المطيري', 'الحربي', 'الدوسري', 'السبيعي', 'الغامدي',
              'الزهراني', 'العنزي', 'البلوي', 'المالكي', 'الرشيدي', 'الشهري', 'العمري']

if len(contacts) < 50:
    for i in range(50 - len(contacts)):
        fn = random.choice(first_names)
        ln = random.choice(last_names)
        c, created = Contact.objects.get_or_create(
            first_name=fn, last_name=ln,
            defaults={
                'email': f'{fn.lower()}.{ln.lower()}@example.com',
                'phone': f'05{random.randint(10000000, 99999999)}',
                'mobile': f'05{random.randint(10000000, 99999999)}',
                'company': random.choice(company_names)[0] if random.random() > 0.3 else '',
                'company_account': random.choice(companies_list) if companies_list and random.random() > 0.4 else None,
                'position': random.choice(['مدير', 'مسؤول مالي', 'مستشار', 'مهندس', 'محلل', 'مدير مشاريع', 'مسؤول مشتريات']),
                'source': random.choice(['website', 'referral', 'social_media', 'phone', 'event']),
                'status': random.choices(['active', 'inactive', 'lost'], weights=[0.8, 0.15, 0.05])[0],
                'assigned_to': random.choice(users),
            }
        )
        if created:
            contacts.append(c)

print(f"  Total contacts: {Contact.objects.count()}")

# Tickets
ticket_subjects = [
    'مشكلة في تسجيل الدخول', 'طلب ترقية الباقة', 'خطأ في عرض الفاتورة',
    'استفسار عن العقد', 'مشكلة في الدفع الإلكتروني', 'طلب إضافة مستخدم جديد',
    'بطء في النظام', 'مشكلة في الطباعة', 'استفسار عن التقارير',
    'مشكلة في تصدير البيانات', 'طلب تعديل بيانات', 'مشكلة في الإشعارات',
    'استفسار عن الخصومات', 'شكوى من جودة الخدمة', 'طلب دعم فني',
    'مشكلة في المزامنة', 'خطأ في حساب الضريبة', 'طلب استرجاع',
]
ticket_categories = ['technical', 'billing', 'general', 'complaint', 'feature_request']
ticket_statuses = ['new', 'in_progress', 'pending_customer', 'resolved', 'closed', 'reopened']
ticket_priorities = ['low', 'medium', 'high', 'critical']

sla_list = list(SLAPolicy.objects.all())
tickets_created = 0
comments_created = 0

for i in range(40):
    contact = random.choice(contacts) if contacts else None
    company = contact.company_account if contact and contact.company_account else (random.choice(companies_list) if companies_list else None)
    sla = random.choice(sla_list) if sla_list else None
    
    status = random.choices(ticket_statuses, weights=[0.1, 0.15, 0.1, 0.25, 0.3, 0.1])[0]
    created_date = date(2026, 1, 1) + timedelta(days=random.randint(0, 180))
    
    ticket = Ticket.objects.create(
        subject=random.choice(ticket_subjects),
        description=f'تفاصيل المشكلة: {random.choice(ticket_subjects)} - تم الإبلاغ عنها من العميل.',
        status=status,
        priority=random.choice(ticket_priorities),
        category=random.choice(ticket_categories),
        contact=contact,
        company=company,
        assigned_to=random.choice(users),
        sla_policy=sla,
        created_by=random.choice(users),
        resolution='تم حل المشكلة بنجاح.' if status in ['resolved', 'closed'] else '',
        resolved_at=created_date + timedelta(days=random.randint(1, 7)) if status in ['resolved', 'closed'] else None,
        first_response_at=created_date + timedelta(hours=random.randint(1, 48)) if status != 'new' else None,
    )
    tickets_created += 1
    
    # Add comments for non-new tickets
    if status in ['in_progress', 'pending_customer', 'resolved', 'closed', 'reopened']:
        for j in range(random.randint(1, 4)):
            TicketComment.objects.create(
                ticket=ticket,
                content=random.choice([
                    'تم فحص المشكلة وسيتم حلها قريباً.',
                    'نحتاج مزيدًا من المعلومات من العميل.',
                    'تم تحديث الحالة.',
                    'الإجراء المطلوب تم تنفيذه.',
                    'بانتظار تأكيد العميل.',
                    'تم إرسال الحل المقترح.',
                ]),
                is_internal=random.choice([True, False]),
                created_by=random.choice(users),
            )
            comments_created += 1

print(f"  Created {tickets_created} tickets, {comments_created} comments")

# Quotations
quotations_created = 0
quotation_items_created = 0

for i in range(25):
    company = random.choice(companies_list) if companies_list else None
    contact = random.choice(contacts) if contacts else None
    q_date = date(2025, 8, 1) + timedelta(days=random.randint(0, 300))
    valid_until = q_date + timedelta(days=30)
    
    subtotal = Decimal('0')
    q_num = f"QT-{q_date.strftime('%Y%m%d')}-{random.randint(1000,9999)}"
    if Quotation.objects.filter(quote_number=q_num).exists():
        continue
    
    status = random.choices(['draft', 'sent', 'accepted', 'rejected', 'expired'], weights=[0.1, 0.2, 0.4, 0.15, 0.15])[0]
    
    quot = Quotation.objects.create(
        quote_number=q_num,
        company=company,
        contact=contact,
        status=status,
        valid_until=valid_until,
        subtotal=Decimal('0'),
        vat_percent=Decimal('15.00'),
        notes='عرض سعر رسمي',
        created_by=random.choice(users),
        converted_to_order=(status == 'accepted'),
    )
    
    # Add items
    num_items = random.randint(2, 6)
    for j in range(num_items):
        prod = random.choice(products) if products else None
        item_name = prod.name if prod else f'خدمة {j+1}'
        qty = Decimal(random.randint(1, 20))
        unit_p = prod.unit_price if prod else Decimal(random.uniform(100, 5000)).quantize(Decimal('0.01'))
        sub = (qty * unit_p).quantize(Decimal('0.01'))
        subtotal += sub
        
        QuotationItem.objects.create(
            quotation=quot,
            item_type='product' if prod else 'service',
            item_name=item_name,
            quantity=qty,
            unit_price=unit_p,
            subtotal=sub,
            order=j,
        )
        quotation_items_created += 1
    
    quot.subtotal = subtotal
    quot.vat_amount = (subtotal * Decimal('0.15')).quantize(Decimal('0.01'))
    quot.total_amount = subtotal + quot.vat_amount
    quot.save(update_fields=['subtotal', 'vat_amount', 'total_amount'])
    quotations_created += 1

print(f"  Created {quotations_created} quotations, {quotation_items_created} items")

# ═══════════════════════════════════════════════════════════════════
# 6. HR: LEAVE REQUESTS
# ═══════════════════════════════════════════════════════════════════
print("\n[6/9] Adding leave requests...")

employees = list(Employee.objects.all())
leave_types = ['annual', 'sick', 'emergency', 'hajj', 'unpaid']
leave_reasons = [
    'إجازة سنوية منتظمة', 'مراجعة طبية', 'ظرف عائلي طارئ', 'أداء مناسك الحج',
    'سفر شخصي', 'مهمة عائلية', 'راحة وإجازة', 'استجمام',
]
lr_count = 0

if employees:
    for emp in employees:
        # Each employee gets 2-5 leave requests
        num_leaves = random.randint(2, 5)
        for _ in range(num_leaves):
            leave_type = random.choice(leave_types)
            start = date(2025, 7, 1) + timedelta(days=random.randint(0, 360))
            days = random.randint(1, 14)
            end = start + timedelta(days=days)
            approval = random.choices(
                ['pending', 'approved', 'rejected', 'cancelled'],
                weights=[0.1, 0.6, 0.15, 0.15]
            )[0]
            
            LeaveRequest.objects.create(
                employee=emp,
                leave_type=leave_type,
                start_date=start,
                end_date=end,
                reason=random.choice(leave_reasons),
                approval_status=approval,
                approved_by=random.choice(users) if approval != 'pending' else None,
                approved_at=(start - timedelta(days=random.randint(1, 7))) if approval != 'pending' else None,
            )
            lr_count += 1
    
    # Also create leave balances
    lb_count = 0
    for emp in employees:
        for lt in leave_types:
            total = 30 if lt == 'annual' else (15 if lt == 'sick' else (10 if lt in ['hajj', 'emergency'] else 0))
            if total > 0:
                used = LeaveRequest.objects.filter(
                    employee=emp, leave_type=lt, approval_status='approved'
                ).count()
                used = min(used * 3, total)
                LeaveBalance.objects.update_or_create(
                    employee=emp, leave_type=lt, year=2026,
                    defaults={'total_days': total, 'used_days': used, 'remaining_days': total - used}
                )
                lb_count += 1
    
    print(f"  Created {lr_count} leave requests, {lb_count} leave balances")
else:
    print("  No employees found, skipping leave requests")

# ═══════════════════════════════════════════════════════════════════
# 7. POS SALES (more data)
# ═══════════════════════════════════════════════════════════════════
print("\n[7/9] Adding POS sales...")

pos_shift, _ = POSShift.objects.get_or_create(
    shift_number='SH-001',
    defaults={
        'opened_by': admin_user,
        'status': 'closed',
        'opened_at': '2026-01-15T08:00:00+03:00',
        'closed_at': '2026-01-15T17:00:00+03:00',
    }
)

pos_products = [
    ('قهوة عربية', Decimal('15.00')),
    ('شاي أحمر', Decimal('10.00')),
    ('عصير برتقال', Decimal('12.00')),
    ('ماء معدني', Decimal('5.00')),
    ('ساندويش', Decimal('18.00')),
    ('كيك', Decimal('8.00')),
    ('بسكويت', Decimal('6.00')),
    ('شوكولاتة', Decimal('7.00')),
]

pos_count = 0
pos_month = date(2025, 7, 1)
while pos_month <= date(2026, 6, 30):
    for day in range(1, 29):
        try:
            sale_date = pos_month.replace(day=day)
        except ValueError:
            continue
        # 5-15 sales per day
        for _ in range(random.randint(5, 15)):
            num_items = random.randint(1, 4)
            items = []
            total = Decimal('0')
            for _ in range(num_items):
                pname, price = random.choice(pos_products)
                qty = random.randint(1, 3)
                item_total = price * qty
                items.append({
                    'product_id': random.randint(1, 100),
                    'name': pname,
                    'quantity': qty,
                    'unit_price': float(price),
                    'discount': 0,
                    'vat': float(item_total * Decimal('0.15')),
                    'total': float(item_total + item_total * Decimal('0.15')),
                })
                total += item_total + item_total * Decimal('0.15')
            
            POSSale.objects.create(
                shift=pos_shift,
                items=items,
                subtotal=float(total / Decimal('1.15')),
                vat_amount=float(total - total / Decimal('1.15')),
                total_amount=float(total),
                discount_amount=0,
                payment_method=random.choice(['cash', 'card', 'mobile']),
                status='completed',
                created_by=random.choice(users),
            )
            pos_count += 1
    pos_month = (pos_month.replace(day=1) + timedelta(days=32)).replace(day=1)

print(f"  Created {pos_count} POS sales")

# ═══════════════════════════════════════════════════════════════════
# 8. STARTUP FINANCE ENTRIES
# ═══════════════════════════════════════════════════════════════════
print("\n[8/9] Adding startup finance entries...")

startup = StartupProfile.objects.first()
if startup:
    entry_count = 0
    fe_month = date(2025, 6, 1)
    revenue_cats = ['اشتراكات', 'خدمات استشارية', 'تدريب', 'دعم فني']
    expense_cats = ['رواتب', 'إيجار', 'تسويق', 'برمجيات', 'بنية تحتية', 'عمليات', 'سفر', 'قانوني']
    
    while fe_month <= date(2026, 6, 30):
        # Revenue entries: 3-8 per month
        for _ in range(random.randint(3, 8)):
            FinancialEntry.objects.create(
                startup=startup,
                entry_type='revenue',
                category=random.choice(revenue_cats),
                amount=Decimal(random.uniform(10000, 150000)).quantize(Decimal('0.01')),
                description=f'إيرادات {random.choice(revenue_cats)} - {fe_month.strftime("%Y-%m")}',
                entry_date=fe_month + timedelta(days=random.randint(0, 27)),
                created_by=admin_user,
            )
            entry_count += 1
        
        # Expense entries: 5-12 per month
        for _ in range(random.randint(5, 12)):
            FinancialEntry.objects.create(
                startup=startup,
                entry_type='expense',
                category=random.choice(expense_cats),
                amount=Decimal(random.uniform(5000, 100000)).quantize(Decimal('0.01')),
                description=f'مصروفات {random.choice(expense_cats)} - {fe_month.strftime("%Y-%m")}',
                entry_date=fe_month + timedelta(days=random.randint(0, 27)),
                created_by=admin_user,
            )
            entry_count += 1
        
        fe_month = (fe_month.replace(day=1) + timedelta(days=32)).replace(day=1)
    
    print(f"  Created {entry_count} financial entries")
else:
    print("  No startup profile found, skipping")

# ═══════════════════════════════════════════════════════════════════
# 9. ADD ANOMALOUS EXPENSE TRANSACTIONS (for better anomaly detection)
# ═══════════════════════════════════════════════════════════════════
print("\n[9/9] Adding anomalous expense transactions...")

expense_accts = list(Account.objects.filter(account_type='expense'))
posted_journal_count = JournalEntry.objects.filter(is_posted=True).count()

if expense_accts:
    # Find or create an expense journal entry with abnormally high amount
    anomaly_count = 0
    for _ in range(5):
        je_date = date(2026, 1, 1) + timedelta(days=random.randint(0, 150))
        je_num = f"JE-ANO-{random.randint(1000,9999)}"
        
        if JournalEntry.objects.filter(entry_number=je_num).exists():
            continue
        
        # Create an abnormally large expense entry
        large_amount = Decimal(random.uniform(500000, 2000000)).quantize(Decimal('0.01'))
        
        je = JournalEntry.objects.create(
            entry_number=je_num,
            entry_type='manual',
            description=f'مصروف استثنائي - {random.choice(["صيانة كبرى", "شراء معدات", "رسوم ترخيص", "غرامة تأخير", "مصروف طارئ"])}',
            entry_date=je_date,
            is_posted=True,
            created_by=admin_user,
        )
        
        # Also create a credit to cash/bank
        cash_acct = Account.objects.filter(account_type='asset').first()
        for acct in [random.choice(expense_accts), cash_acct]:
            if acct:
                Transaction.objects.create(
                    journal_entry=je,
                    account=acct,
                    transaction_type='debit' if acct.account_type == 'expense' else 'credit',
                    amount=large_amount,
                    description=f'مصروف استثنائي',
                )
        anomaly_count += 1
    
    print(f"  Created {anomaly_count} anomalous expense transactions")

# ═══════════════════════════════════════════════════════════════════
# FINAL SUMMARY
# ═══════════════════════════════════════════════════════════════════
after = count_all()
print(f"\n{'='*50}")
print(f"  AFTER SEEDING:")
for k in sorted(before.keys()):
    b = before[k]
    a = after[k]
    diff = a - b
    if diff > 0:
        print(f"    {k}: {b} → {a} (+{diff})")
    else:
        print(f"    {k}: {a} (no change)")

print(f"\n{'='*50}")
print(f"  ✅ Seed data generation complete!")
print(f"{'='*50}")