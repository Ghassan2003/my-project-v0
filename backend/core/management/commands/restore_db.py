"""
Management command to restore database from backup.
Usage: python manage.py restore_db /path/to/backup.zip
"""

import os
import zipfile

from django.core.management.base import BaseCommand

EXTRACT_DIR = '/tmp/erp_restore/'


def _is_safe_path(name, extract_to):
    """Check that a zip member path resolves to within the target directory (zip-slip prevention)."""
    target = os.path.realpath(os.path.join(extract_to, name))
    return target.startswith(os.path.realpath(extract_to) + os.sep) or target == os.path.realpath(extract_to)


class Command(BaseCommand):
    help = 'Restore database from a backup ZIP file'

    def add_arguments(self, parser):
        parser.add_argument('backup_file', type=str, help='Path to backup ZIP file')

    def handle(self, *args, **options):
        backup_file = options['backup_file']

        if not os.path.exists(backup_file):
            self.stderr.write(self.style.ERROR(f'الملف غير موجود: {backup_file}'))
            return

        # Extract ZIP
        extracted = False
        json_file = None
        os.makedirs(EXTRACT_DIR, exist_ok=True)
        with zipfile.ZipFile(backup_file, 'r') as zf:
            for name in zf.namelist():
                if name.endswith('.json'):
                    if not _is_safe_path(name, EXTRACT_DIR):
                        self.stderr.write(self.style.ERROR(f'Unsafe zip member path: {name}'))
                        return
                    zf.extract(name, EXTRACT_DIR)
                    json_file = os.path.join(EXTRACT_DIR, os.path.basename(name))
                    extracted = True
                    break

        if not extracted or not json_file:
            self.stderr.write(self.style.ERROR('لم يتم العثور على ملف JSON في الأرشيف'))
            return

        self.stdout.write(self.style.WARNING('سيتم استبدال جميع البيانات الحالية'))
        confirm = input('هل أنت متأكد؟ (yes/no): ')
        if confirm.lower() != 'yes':
            self.stdout.write('تم الإلغاء')
            return

        from django.core.management import call_command
        call_command('loaddata', json_file)

        # Clean up
        if os.path.exists(json_file):
            os.remove(json_file)
        if os.path.exists(EXTRACT_DIR):
            try:
                os.rmdir(EXTRACT_DIR)
            except OSError:
                pass

        self.stdout.write(self.style.SUCCESS('تم استعادة البيانات بنجاح'))
