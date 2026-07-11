"""Management command to seed sample invoicing data."""
from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import date, timedelta
from invoicing.models import Invoice, InvoiceItem, Payment, PaymentReminder

class Command(BaseCommand):
    help = 'Seed sample invoices for the ERP system'

    def add_arguments(self, parser):
        parser.add_argument(
            '--clear', action='store_true',
            help='Clear all existing invoices and payments before seeding',
        )

    def handle(self, *args, **options):
        if options['clear']:
            Payment.objects.all().delete()
            InvoiceItem.objects.all().delete()
            Invoice.objects.all().delete()
            PaymentReminder.objects.all().delete()
            self.stdout.write(self.style.WARNING('Cleared all invoices, payments, and reminders.'))

        self.stdout.write('Creating sample invoicing data...')
        try:
            from sales.models import Customer, SalesOrder, SalesOrderItem
            from users.models import User
        except ImportError as e:
            self.stdout.write(f'Skipping - missing dependency: {e}')
            return

        admin = User.objects.filter(role='admin').first() or User.objects.filter(is_superuser=True).first()
        if not admin:
            self.stdout.write('No admin user found. Skipping.')
            return

        customers = list(Customer.objects.filter(is_active=True)[:5])

        if not customers:
            self.stdout.write('No customers found. Run seed_sales first.')
            return

        # Hardcoded product names and prices (inventory module removed)
        sample_products = [
            {'name': 'حاسوب محمول Dell Latitude', 'unit_price': 4200.00},
            {'name': 'شاشة عرض 27 بوصة Samsung', 'unit_price': 1100.00},
            {'name': 'طابعة ليزر HP LaserJet', 'unit_price': 2300.00},
        ]

        count = 0
        for i, customer in enumerate(customers):
            issue_date = date.today() - timedelta(days=i * 28)
            inv_num = f'INV-{issue_date.strftime("%Y%m%d")}-{customer.id:03d}-{(i+1):02d}'
            subtotal = 0
            inv, created = Invoice.objects.get_or_create(
                invoice_number=inv_num,
                defaults={
                    'invoice_type': 'sales',
                    'customer': customer,
                    'issue_date': issue_date,
                    'due_date': issue_date + timedelta(days=30),
                    'discount_type': 'percentage',
                    'discount_value': 5 if i == 0 else 0,
                    'vat_rate': 15,
                    'status': ['paid', 'paid', 'paid', 'paid', 'sent'][i] if i < 5 else 'draft',
                    'payment_status': ['paid', 'paid', 'paid', 'paid', 'unpaid'][i] if i < 5 else 'unpaid',
                    'created_by': admin,
                    'company_tax_number': '300000000000003',
                    'currency': 'SAR',
                }
            )
            if not created:
                continue
            count += 1

            for j, product in enumerate(sample_products):
                qty = (j + 1) * 2
                price = product['unit_price']
                item_sub = qty * price
                vat = item_sub * 0.15
                InvoiceItem.objects.create(
                    invoice=inv,
                    product_name=product['name'],
                    description=product['name'],
                    quantity=qty,
                    unit_price=price,
                    subtotal=item_sub,
                    vat_rate=15,
                    vat_amount=round(vat, 2),
                    total=round(item_sub + vat, 2),
                )
                subtotal += item_sub

            inv.subtotal = subtotal
            inv.recalculate_totals()
            inv.save()

        # Create payments
        invoices = Invoice.objects.filter(payment_status='paid')
        for idx, inv in enumerate(invoices):
            pay_date = inv.issue_date + timedelta(days=7)
            pay_num = f'PAY-{inv.issue_date.strftime("%Y%m%d")}-{(idx+1):04d}'
            Payment.objects.get_or_create(
                payment_number=pay_num,
                defaults={
                    'invoice': inv,
                    'amount': inv.total_amount,
                    'payment_method': 'bank_transfer',
                    'payment_date': pay_date,
                    'reference_number': f'TRF-{date.today().strftime("%Y%m%d")}',
                    'created_by': admin,
                }
            )

        self.stdout.write(f'Done! Created {count} invoices with items and payments.')
