# -*- coding: utf-8 -*-
"""
Comprehensive seed script for ERP system - USD and SYP currencies only.
Usage: python manage.py shell < core/seed_all_models.py
Or: exec(open('core/seed_all_models.py').read()) in Django shell
"""

from django.core.management.base import BaseCommand
from django.utils import timezone
from decimal import Decimal
from datetime import timedelta
import random

class Command(BaseCommand):
    help = 'Seed all modules with sample data (USD and SYP)'

def seed_all():
    from accounting.models import Account, AccountType
    from accounting.multicurrency import Currency, Branch, update_exchange_rate
    from sales.models import Customer, Product, SalesOrder, SalesOrderItem
    from purchases.models import Supplier
    from users.models import User
    from hr.models import Department
    from projects.models import Project
    print("Seeding currencies (SYP, USD)...")
    Currency.objects.get_or_create(code='SYP', defaults={'name': 'الليرة السورية', 'name_en': 'Syrian Pound', 'symbol': 'ل.س', 'is_default': True, 'exchange_rate': Decimal('1.0')})
    Currency.objects.get_or_create(code='USD', defaults={'name': 'الدولار الأمريكي', 'name_en': 'US Dollar', 'symbol': '$', 'is_default': False, 'exchange_rate': Decimal('1500.000000')})
    print("Seeding branches...")
    syp = Currency.objects.get(code='SYP')
    Branch.objects.get_or_create(code='HQ', defaults={'name': 'المقر الرئيسي', 'name_en': 'Headquarters', 'is_headquarters': True, 'default_currency': syp})
    Branch.objects.get_or_create(code='BR-DAM', defaults={'name': 'فرع دمشق', 'name_en': 'Damascus Branch', 'city': 'دمشق', 'country': 'سوريا', 'default_currency': syp})
    Branch.objects.get_or_create(code='BR-ALEP', defaults={'name': 'فرع حلب', 'name_en': 'Aleppo Branch', 'city': 'حلب', 'country': 'سوريا', 'default_currency': syp})
    print("Seeding accounts...")
    accounts = [
        {'code': '1000', 'name': 'الأصول', 'account_type': AccountType.ASSET},
        {'code': '1100', 'name': 'المدينون', 'account_type': AccountType.ASSET},
        {'code': '1200', 'name': 'المخزون', 'account_type': AccountType.ASSET},
        {'code': '2000', 'name': 'الخصوم', 'account_type': AccountType.LIABILITY},
        {'code': '2100', 'name': 'الدائنون', 'account_type': AccountType.LIABILITY},
        {'code': '3000', 'name': 'حقوق الملكية', 'account_type': AccountType.EQUITY},
        {'code': '4000', 'name': 'الإيرادات', 'account_type': AccountType.INCOME},
        {'code': '4100', 'name': 'إيرادات المبيعات', 'account_type': AccountType.INCOME},
        {'code': '5000', 'name': 'المصروفات', 'account_type': AccountType.EXPENSE},
        {'code': '5200', 'name': 'رواتب', 'account_type': AccountType.EXPENSE},
    ]
    for acc in accounts: Account.objects.get_or_create(code=acc['code'], defaults={'name': acc['name'], 'account_type': acc['account_type']})
    print("Seeding users...")
    User.objects.get_or_create(username='admin', defaults={'email': 'admin@company.com', 'role': 'admin', 'first_name': 'مدير', 'last_name': 'النظام', 'is_staff': True, 'is_superuser': True})[0]
    users_data = [
        {'username': 'sales1', 'email': 'sales1@company.com', 'role': 'sales', 'first_name': 'محمد', 'last_name': 'مبيعات'},
        {'username': 'sales2', 'email': 'sales2@company.com', 'role': 'sales', 'first_name': 'فاطمة', 'last_name': 'بيع'},
        {'username': 'accountant', 'email': 'accountant@company.com', 'role': 'accountant', 'first_name': 'أحمد', 'last_name': 'محاسب'},
        {'username': 'hr1', 'email': 'hr1@company.com', 'role': 'hr', 'first_name': 'سارة', 'last_name': 'موارد'},
        {'username': 'purchaser', 'email': 'purchaser@company.com', 'role': 'purchasing', 'first_name': 'خالد', 'last_name': 'مشتريات'},
    ]
    for u in users_data: User.objects.get_or_create(username=u['username'], defaults=u)
    print("Seeding products...")
    products = [
        {'name': 'لاب توب Dell Inspiron', 'sku': 'DL-INSP-001', 'category': 'goods', 'unit_price': Decimal('1200')},
        {'name': 'شاشة Samsung 27 بوصة', 'sku': 'SAM-27-002', 'category': 'goods', 'unit_price': Decimal('350')},
        {'name': 'طابعة HP LaserJet', 'sku': 'HP-LJ-003', 'category': 'goods', 'unit_price': Decimal('280')},
        {'name': 'خدمات استشارية', 'sku': 'SVC-001', 'category': 'services', 'unit_price': Decimal('150')},
        {'name': 'اشتراك سحابي', 'sku': 'SUB-001', 'category': 'subscription', 'unit_price': Decimal('50')},
    ]
    for p in products: Product.objects.get_or_create(sku=p['sku'], defaults=p)
    print("Seeding customers...")
    customers = [
        {'name': 'شركة التقنية المتقدمة', 'email': 'info@tech.com', 'phone': '0114455666', 'customer_type': 'company'},
        {'name': 'مؤسسة النور', 'email': 'contact@noor.com', 'phone': '023778899', 'customer_type': 'company'},
        {'name': 'محمد علي', 'email': 'mohammad@example.com', 'phone': '0933445566', 'customer_type': 'individual'},
        {'name': 'فاطمة حسن', 'email': 'fatima@example.com', 'phone': '0944556677', 'customer_type': 'individual'},
        {'name': 'شركة الأمل التجارية', 'email': 'sales@amal.com', 'phone': '011223344', 'customer_type': 'company'},
    ]
    for c in customers: Customer.objects.get_or_create(email=c['email'], defaults=c)
    print("Seeding sales orders (50 orders)...")
    customers_list = list(Customer.objects.all())
    admin = User.objects.filter(is_superuser=True).first()
    product_names = ['لاب توب Dell Inspiron', 'شاشة Samsung 27 بوصة', 'طابعة HP LaserJet', 'خدمات استشارية']
    statuses = ['draft', 'confirmed', 'shipped', 'delivered']
    base_date = timezone.now().date()
    for i in range(50):
        if customers_list:
            customer = customers_list[i % len(customers_list)]
            order_date = base_date - timedelta(days=i*3)
            order = SalesOrder.objects.create(customer=customer, status=statuses[i % len(statuses)], order_date=order_date)
            SalesOrderItem.objects.create(order=order, product_name=product_names[i % len(product_names)], quantity=random.randint(1,5), unit_price=Decimal(str(random.randint(50,1500))))
    print("Seeding suppliers...")
    suppliers = [{'name': 'مورد الإلكترونيات', 'email': 'elec@supplier.com', 'phone': '011998877'}, {'name': 'مورد المواد الخام', 'email': 'raw@supplier.com', 'phone': '022665544'}]
    for s in suppliers: Supplier.objects.get_or_create(email=s['email'], defaults=s)
    print("Seeding HR departments...")
    for d in [{'name': 'تكنولوجيا المعلومات'}, {'name': 'المالية'}, {'name': 'الموارد البشرية'}, {'name': 'المبيعات'}]: Department.objects.get_or_create(name=d['name'], defaults=d)
    print("Seeding projects...")
    base_date = timezone.now().date()
    for p in [{'name': 'تطوير المنصة السحابية', 'status': 'active', 'start_date': base_date, 'budget': Decimal('5000000')}, {'name': 'تحسين واجهة المستخدم', 'status': 'planning', 'start_date': base_date, 'budget': Decimal('2500000')}]: Project.objects.get_or_create(name=p['name'], defaults=p)
    print("Seeding complete!")

if __name__ == '__main__': seed_all()