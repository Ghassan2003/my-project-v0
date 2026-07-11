"""
RIADAH ERP — Seed Data Part 2: POS Sales, Startup Finance Entries, Anomalous Transactions.
Run: DJANGO_SECRET_KEY=train python manage.py shell < seed_data_part2.py
"""
import os, sys, random
from decimal import Decimal
from datetime import date, timedelta, datetime
from django.utils import timezone as tz

os.environ['DJANGO_SETTINGS_MODULE'] = 'core.settings.dev'
import django
django.setup()

from django.contrib.auth import get_user_model
User = get_user_model()
users = list(User.objects.all())
admin_user = users[0]
random.seed(42)

from pos.models import POSSale, POSShift
from startup_finance.models import StartupProfile, FinancialEntry
from accounting.models import Account, JournalEntry, Transaction

# ── 7. POS SALES ─────────────────────────────────────────────────
print("\n[7/9] Adding POS sales...")

pos_shift, created = POSShift.objects.get_or_create(
    shift_number='SH-SEED-001',
    defaults={
        'cashier': admin_user,
        'status': 'closed',
        'opening_cash': 5000.00,
        'closing_cash': 15000.00,
        'expected_cash': 15000.00,
        'difference': 0,
        'total_sales': 10000.00,
        'total_transactions': 100,
        'total_refunds': 0,
        'notes': 'وردية تجريبية',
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
receipt_seq = 1
pos_month = date(2025, 7, 1)
while pos_month <= date(2026, 6, 30):
    days_in_month = (pos_month.replace(day=1) + timedelta(days=32)).replace(day=1) - timedelta(days=1)
    max_day = days_in_month.day
    for day in range(1, max_day + 1):
        try:
            sale_date = pos_month.replace(day=day)
        except ValueError:
            continue
        if sale_date > date(2026, 7, 5):
            continue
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
            
            sale_dt = tz.make_aware(datetime.combine(sale_date, datetime.min.time()) + timedelta(hours=random.randint(8, 20), minutes=random.randint(0, 59)))
            rcpt_num = f"RCP-{sale_date.strftime('%Y%m%d')}-{str(receipt_seq).zfill(7)}"
            receipt_seq += 1
            POSSale(
                shift=pos_shift,
                receipt_number=rcpt_num,
                items=items,
                subtotal=float(total / Decimal('1.15')),
                vat_amount=float(total - total / Decimal('1.15')),
                total_amount=float(total),
                discount_amount=0,
                payment_method=random.choice(['cash', 'card', 'mobile']),
                status='completed',
                created_at=sale_dt,
            ).save(_skip_vat=True)
            pos_count += 1
    pos_month = (pos_month.replace(day=1) + timedelta(days=32)).replace(day=1)

print(f"  Created {pos_count} POS sales")

# ── 8. STARTUP FINANCE ENTRIES ───────────────────────────────────
print("\n[8/9] Adding startup finance entries...")

startup = StartupProfile.objects.first()
if startup:
    entry_count = 0
    fe_month = date(2025, 6, 1)
    revenue_cats = ['اشتراكات', 'خدمات استشارية', 'تدريب', 'دعم فني']
    expense_cats = ['رواتب', 'إيجار', 'تسويق', 'برمجيات', 'بنية تحتية', 'عمليات', 'سفر', 'قانوني']
    fe_seq = 0
    
    while fe_month <= date(2026, 6, 30):
        for _ in range(random.randint(3, 8)):
            fe_seq += 1
            cat = random.choice(revenue_cats)
            FinancialEntry.objects.create(
                startup=startup,
                entry_type='revenue',
                category=cat,
                amount=Decimal(random.uniform(10000, 150000)).quantize(Decimal('0.01')),
                description=f'إيرادات {cat} - {fe_month.strftime("%Y-%m")}',
                entry_date=fe_month + timedelta(days=random.randint(0, 27)),
                idempotency_key=f'rev-{fe_month.strftime("%Y%m")}-{fe_seq}',
                created_by=admin_user,
            )
            entry_count += 1
        for _ in range(random.randint(5, 12)):
            fe_seq += 1
            cat = random.choice(expense_cats)
            FinancialEntry.objects.create(
                startup=startup,
                entry_type='expense',
                category=cat,
                amount=Decimal(random.uniform(5000, 100000)).quantize(Decimal('0.01')),
                description=f'مصروفات {cat} - {fe_month.strftime("%Y-%m")}',
                entry_date=fe_month + timedelta(days=random.randint(0, 27)),
                idempotency_key=f'exp-{fe_month.strftime("%Y%m")}-{fe_seq}',
                created_by=admin_user,
            )
            entry_count += 1
        fe_month = (fe_month.replace(day=1) + timedelta(days=32)).replace(day=1)
    print(f"  Created {entry_count} financial entries")
else:
    print("  No startup profile found, skipping")

# ── 9. ANOMALOUS EXPENSE TRANSACTIONS ────────────────────────────
print("\n[9/9] Adding anomalous expense transactions...")

expense_accts = list(Account.objects.filter(account_type='expense'))
if expense_accts:
    cash_acct = Account.objects.filter(account_type='asset').first()
    anomaly_count = 0
    for _ in range(5):
        je_date = date(2026, 1, 1) + timedelta(days=random.randint(0, 150))
        je_num = f"JE-ANO-{random.randint(1000,9999)}"
        if JournalEntry.objects.filter(entry_number=je_num).exists():
            continue
        large_amount = Decimal(random.uniform(500000, 2000000)).quantize(Decimal('0.01'))
        je = JournalEntry.objects.create(
            entry_number=je_num,
            entry_type='manual',
            description=f'مصروف استثنائي - {random.choice(["صيانة كبرى", "شراء معدات", "رسوم ترخيص", "غرامة تأخير", "مصروف طارئ"])}',
            entry_date=je_date,
            is_posted=True,
            created_by=admin_user,
        )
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
else:
    print("  No expense accounts found, skipping")

print(f"\n{'='*50}")
print(f"  Seed data part 2 complete!")
print(f"{'='*50}")