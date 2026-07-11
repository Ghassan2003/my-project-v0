"""
Management command to create a default admin user for initial setup.
Usage: python manage.py create_admin [--username USERNAME] [--email EMAIL]
"""

import getpass
from django.core.management.base import BaseCommand, CommandError
from users.models import User


class Command(BaseCommand):
    help = 'Creates a default admin user for the ERP system'

    def add_arguments(self, parser):
        parser.add_argument(
            '--username', type=str, default='admin',
            help='Admin username (default: admin)'
        )
        parser.add_argument(
            '--email', type=str, default='admin@erp-system.com',
            help='Admin email (default: admin@erp-system.com)'
        )

    def handle(self, *args, **options):
        username = options['username']
        email = options['email']

        if User.objects.filter(username=username).exists():
            self.stdout.write(
                self.style.WARNING(f'User "{username}" already exists. Skipping.')
            )
            return

        password = getpass.getpass('Password: ')
        password_confirm = getpass.getpass('Password (again): ')

        if password != password_confirm:
            raise CommandError('Passwords do not match!')

        if len(password) < 8:
            raise CommandError('Password must be at least 8 characters.')

        user = User.objects.create_superuser(
            username=username,
            email=email,
            password=password,
            role='admin',
            first_name='مدير',
            last_name='النظام',
        )
        user.record_password_change(password)
        self.stdout.write(
            self.style.SUCCESS(
                f'Admin user created successfully!\n'
                f'  Username: {username}\n'
                f'  Email: {email}'
            )
        )