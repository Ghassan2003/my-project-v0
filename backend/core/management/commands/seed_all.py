"""
Management command to seed the database with initial data for all modules.
Usage: python manage.py seed_all
       python manage.py seed_all --clear
"""

from django.core.management.base import BaseCommand
from django.core.management import call_command
from django.contrib.auth import get_user_model
from users.models import Permission, RolePermission

User = get_user_model()


class Command(BaseCommand):
    help = 'Seed the database with initial reference data for all modules'

    def add_arguments(self, parser):
        parser.add_argument(
            '--clear', action='store_true',
            help='Clear existing data before seeding',
        )

    def handle(self, *args, **options):
        clear = options['clear']

        # ===== 1. Create admin user + permissions =====
        self.stdout.write(self.style.MIGRATE_HEADING('[1/23] إنشاء مستخدم المدير والصلاحيات...'))
        self._seed_admin()

        # ===== 2. Seed all modules =====
        seed_commands = [
            ('accounting',   'seed_accounts'),
            ('sales',        'seed_sales'),
            ('purchases',    'seed_purchases'),
            ('hr',           'seed_hr'),
            ('projects',     'seed_projects'),
            ('documents',    'seed_documents'),
            ('maintenance',  'seed_maintenance'),
            ('videos',       'seed_videos'),
            ('payroll',      'seed_payroll'),
            ('invoicing',    'seed_invoicing'),
            ('pos',          'seed_pos'),
            ('payments',     'seed_payments'),
            ('attachments',  'seed_attachments'),
            ('tenders',      'seed_tenders'),
            ('importexport', 'seed_importexport'),
            ('equipmaint',   'seed_equipmaint'),
            ('crm',          'seed_crm'),
            ('analytics',    'generate_ml_seed_data'),
            ('startup_finance', 'seed_startup_finance'),
            ('auditlog',     'seed_auditlog'),
            ('notifications','seed_notifications'),
        ]

        for i, (module, cmd_name) in enumerate(seed_commands, start=2):
            self.stdout.write(self.style.MIGRATE_HEADING(f'[{i}/23] زرع بيانات {module}...'))
            try:
                opts = ['--clear'] if clear else []
                call_command(cmd_name, *opts)
                self.stdout.write(self.style.SUCCESS(f'  ✅ {module}'))
            except Exception as e:
                self.stdout.write(self.style.WARNING(f'  ⚠️ {module}: {e}'))

        self.stdout.write(self.style.SUCCESS('\n✅ تم زرع جميع البيانات بنجاح!'))
        self.stdout.write(self.style.SUCCESS('مستخدم المدير: admin / Admin@123456'))

    def _seed_admin(self):
        """Create admin user and assign all permissions."""
        # Create admin user
        if not User.objects.filter(username='admin').exists():
            User.objects.create_superuser(
                username='admin',
                email='admin@riadah.com',
                password='Admin@123456',
                first_name='مدير',
                last_name='النظام',
                role='admin',
                phone='0500000000',
            )
            self.stdout.write('  ✅ تم إنشاء مستخدم المدير')
        else:
            self.stdout.write('  ℹ️ مستخدم المدير موجود مسبقاً')

        # Create permissions
        if Permission.objects.exists():
            self.stdout.write('  ℹ️ الصلاحيات موجودة مسبقاً')
        else:
            from users.models import Permission
            for module in Permission.MODULE_CHOICES:
                module_code = module[0]
                for action in Permission.ACTION_CHOICES:
                    action_code = action[0]
                    Permission.objects.get_or_create(
                        module=module_code,
                        action=action_code,
                        defaults={
                            'code': f'{module_code}_{action_code}',
                            'description': f'{module[1]} - {action[1]}',
                        }
                    )
            self.stdout.write('  ✅ تم إنشاء الصلاحيات')

        # Assign all permissions to admin role
        all_perms = Permission.objects.all()
        existing = set(RolePermission.objects.filter(role='admin').values_list('permission_id', flat=True))
        new_perms = [RolePermission(role='admin', permission_id=p.id) for p in all_perms if p.id not in existing]
        if new_perms:
            RolePermission.objects.bulk_create(new_perms)
        self.stdout.write('  ✅ تم تعيين الصلاحيات لدور المدير')