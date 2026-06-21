"""
Management command to create sample customers and sales orders for testing.
Usage: python manage.py seed_sales
"""

from django.core.management.base import BaseCommand
from django.utils import timezone
from datetime import timedelta
from sales.models import Customer, SalesOrder, SalesOrderItem


class Command(BaseCommand):
    help = 'Creates sample customers and sales orders for testing'

    def add_arguments(self, parser):
        parser.add_argument(
            '--clear', action='store_true',
            help='Clear all existing customers and orders before seeding',
        )

    def handle(self, *args, **options):
        if options['clear']:
            SalesOrderItem.objects.all().delete()
            SalesOrder.objects.all().delete()
            Customer.objects.all().delete()
            self.stdout.write(self.style.WARNING('Cleared all customers and orders.'))

        customers_data = [
            {'name': 'شركة الفا التقنية', 'email': 'info@alfatech.com', 'phone': '0501234567', 'address': 'الرياض، حي العليا، شارع التحلية'},
            {'name': 'مؤسسة النور للتجارة', 'email': 'sales@alnoor.com', 'phone': '0559876543', 'address': 'جدة، حي الروضة، طريق الملك فهد'},
            {'name': 'شركة البناء المتقدم', 'email': 'contact@advanced-bldg.com', 'phone': '0531112233', 'address': 'الدمام، حي الشاطئ، طريق الخليج'},
            {'name': 'مكتبة المعرفة', 'email': 'info@knowledge-books.com', 'phone': '0544455666', 'address': 'المدينة المنورة، حي العزيزية'},
            {'name': 'مستشفى السلام التخصصي', 'email': 'procurement@alsalam-hospital.com', 'phone': '0567788990', 'address': 'الرياض، حي النزهة، شارع الحسن'},
        ]

        created_customers = 0
        for data in customers_data:
            _, created = Customer.objects.get_or_create(
                email=data['email'], defaults=data
            )
            if created:
                created_customers += 1

        self.stdout.write(self.style.SUCCESS(f'Created {created_customers} customer(s). Total: {Customer.objects.count()}'))

        # Seed orders use product names directly (inventory module not available)
        # Try to create sample orders with hardcoded product names
        try:
            from users.models import User
            admin_user = User.objects.filter(role='admin').first()

            # Create 3 sample orders using product names instead of FK
            customers = list(Customer.objects.all())
            base_date = timezone.now().date()
            product_templates = [
                {'product_name': 'لاب توب HP ProBook', 'unit_price': 4500.00},
                {'product_name': 'شاشة Dell 24 بوصة', 'unit_price': 1200.00},
                {'product_name': 'ماوس لاسلكي Logitech', 'unit_price': 150.00},
                {'product_name': 'لوحة مفاتيح ميكانيكية', 'unit_price': 350.00},
                {'product_name': 'جهاز عرض Samsung 4K', 'unit_price': 3200.00},
            ]

            orders_data = []
            for i in range(20):
                customer = customers[i % len(customers)]
                order_date = base_date - timedelta(weeks=i)
                second_template = product_templates[(i + 1) % len(product_templates)]
                if second_template['product_name'] == product_templates[0]['product_name']:
                    second_template = product_templates[1]

                orders_data.append({
                    'customer': customer,
                    'status': 'delivered' if i % 3 == 0 else 'confirmed',
                    'order_date': order_date,
                    'items': [
                        {
                            'product_name': product_templates[0]['product_name'],
                            'quantity': 1 + (i % 3),
                            'unit_price': product_templates[0]['unit_price'],
                        },
                        {
                            'product_name': second_template['product_name'],
                            'quantity': 1 + ((i + 1) % 2),
                            'unit_price': second_template['unit_price'],
                        },
                    ],
                })

            created_orders = 0
            for order_data in orders_data:
                order_items = order_data.pop('items')
                order, created = SalesOrder.objects.get_or_create(
                    customer=order_data['customer'],
                    status=order_data['status'],
                    order_date=order_data['order_date'],
                    defaults={**order_data, 'created_by': admin_user},
                )
                if created:
                    for item_data in order_items:
                        SalesOrderItem.objects.create(
                            order=order,
                            product_name=item_data['product_name'],
                            quantity=item_data['quantity'],
                            unit_price=item_data['unit_price'],
                        )
                    order.calculate_totals()
                    created_orders += 1

            self.stdout.write(self.style.SUCCESS(f'Created {created_orders} order(s). Total: {SalesOrder.objects.count()}'))

        except Exception as e:
            self.stdout.write(self.style.WARNING(f'Could not create orders: {e}'))
