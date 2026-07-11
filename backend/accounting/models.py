"""
Accounting models for ERP System - Phase 4.
Provides Chart of Accounts, Journal Entries, and Transactions with
automatic integration with the Sales module.
"""

from django.db import models, transaction, IntegrityError
from django.db.models import F, Case, When, Value, Sum, DecimalField
from django.db.models.functions import Coalesce
from django.utils import timezone


def _today():
    return timezone.now().date()


# =============================================
# Account Type Choices
# =============================================

class AccountType(models.TextChoices):
    ASSET = 'asset', 'أصول'
    LIABILITY = 'liability', 'خصوم'
    EQUITY = 'equity', 'حقوق ملكية'
    INCOME = 'income', 'إيرادات'
    EXPENSE = 'expense', 'مصروفات'


class Account(models.Model):
    """
    Chart of Accounts - represents each financial account.
    Uses a hierarchical code system (e.g., 1000 for Assets, 1100 for Current Assets).
    """

    code = models.CharField(
        max_length=20,
        unique=True,
        verbose_name='رمز الحساب',
        db_index=True,
        help_text='رمز فريد للحساب (مثال: 1000)',
    )
    name = models.CharField(
        max_length=255,
        verbose_name='اسم الحساب',
    )
    name_en = models.CharField(
        max_length=255,
        blank=True,
        default='',
        verbose_name='اسم الحساب (إنجليزي)',
    )
    account_type = models.CharField(
        max_length=20,
        choices=AccountType.choices,
        verbose_name='نوع الحساب',
        db_index=True,
    )
    parent = models.ForeignKey(
        'self',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='children',
        verbose_name='الحساب الرئيسي',
        help_text='الحساب الأب في الهيكل الهرمي',
    )
    description = models.TextField(
        blank=True,
        default='',
        verbose_name='الوصف',
    )
    is_active = models.BooleanField(
        default=True,
        verbose_name='نشط',
        db_index=True,
    )
    current_balance = models.DecimalField(
        max_digits=16,
        decimal_places=2,
        default=0,
        verbose_name='الرصيد الحالي',
        help_text='الرصيد الحالي للحساب (يُحدّث تلقائياً)',
    )
    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name='تاريخ الإنشاء',
    )
    updated_at = models.DateTimeField(
        auto_now=True,
        verbose_name='تاريخ التحديث',
    )

    class Meta:
        verbose_name = 'حساب'
        verbose_name_plural = 'الدليل المحاسبي'
        ordering = ['code']

    def __str__(self):
        return f'{self.code} - {self.name}'

    def recalculate_balance(self):
        """Recalculate the current balance from all transactions (single query)."""
        is_debit_type = self.account_type in (AccountType.ASSET, AccountType.EXPENSE)
        multiplier = 1 if is_debit_type else -1

        aggregated = self.transactions.aggregate(
            net=Coalesce(
                Sum(
                    Case(
                        When(transaction_type='debit', then=F('amount')),
                        When(transaction_type='credit', then=-F('amount')),
                    ),
                    output_field=DecimalField(max_digits=16, decimal_places=2),
                ),
                Value(0, output_field=DecimalField(max_digits=16, decimal_places=2)),
            )
        )['net']

        self.current_balance = aggregated * multiplier
        self.save(update_fields=['current_balance', 'updated_at'])
        return self.current_balance

    def get_children_balances(self):
        """Get total balance from all child accounts."""
        total = self.children.filter(is_active=True).aggregate(
            total=Coalesce(Sum('current_balance'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['total']
        return total


class JournalEntry(models.Model):
    """
    Journal Entry - represents a complete accounting transaction.
    Every journal entry must have at least two transactions (double-entry).
    The total debits must always equal the total credits.
    """

    ENTRY_TYPE_CHOICES = (
        ('manual', 'يدوي'),
        ('sale', 'عملية بيع'),
        ('payment', 'عملية دفع'),
        ('adjustment', 'تسوية'),
        ('allocation', 'توزيع تكلفة'),
    )

    entry_number = models.CharField(
        max_length=50,
        unique=True,
        verbose_name='رقم القيد',
        db_index=True,
        editable=False,
    )
    entry_type = models.CharField(
        max_length=20,
        choices=ENTRY_TYPE_CHOICES,
        default='manual',
        verbose_name='نوع القيد',
        db_index=True,
    )
    description = models.CharField(
        max_length=500,
        verbose_name='الوصف',
    )
    reference = models.CharField(
        max_length=100,
        blank=True,
        default='',
        verbose_name='المرجع',
        help_text='رقم مرجعي (مثال: رقم أمر البيع)',
    )
    entry_date = models.DateField(
        default=_today,
        verbose_name='تاريخ القيد',
        db_index=True,
    )
    is_posted = models.BooleanField(
        default=False,
        verbose_name='مرحّل',
        help_text='هل تم ترحيل القيد إلى الحسابات',
    )
    created_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        verbose_name='أنشئ بواسطة',
    )
    sales_order = models.ForeignKey(
        'sales.SalesOrder',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='journal_entries',
        verbose_name='أمر البيع المرتبط',
    )
    created_at = models.DateTimeField(
        auto_now_add=True,
        verbose_name='تاريخ الإنشاء',
    )
    updated_at = models.DateTimeField(
        auto_now=True,
        verbose_name='تاريخ التحديث',
    )

    class Meta:
        verbose_name = 'قيد يومية'
        verbose_name_plural = 'قيود اليومية'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.entry_number} - {self.description}'

    @staticmethod
    def _next_sequence(today_str):
        """
        Atomically determine the next sequence number for today.
        Uses select_for_update to prevent concurrent requests from reading
        the same last entry and generating duplicate numbers.
        """
        prefix = f'JE-{today_str}'
        # Lock the last row for today to serialize concurrent number generation
        last_entry = (
            JournalEntry.objects
            .filter(entry_number__startswith=prefix)
            .order_by('-entry_number')
            .select_for_update()
            .first()
        )
        if last_entry:
            try:
                return int(last_entry.entry_number.split('-')[-1]) + 1
            except (ValueError, IndexError):
                return 1
        return 1

    def generate_entry_number(self):
        """Generate a unique entry number: JE-YYYYMMDD-XXXX.

        NOTE: This method must be called inside a transaction.atomic() block
        (the save() method ensures this). Do not call it standalone for
        concurrent-safe behavior.
        """
        today_str = timezone.now().strftime('%Y%m%d')
        seq = self._next_sequence(today_str)
        return f'JE-{today_str}-{seq:04d}'

    def save(self, *args, **kwargs):
        """Auto-generate entry number if not set.

        Uses select_for_update inside an atomic block to prevent race conditions
        when two concurrent requests try to create a journal entry simultaneously.
        """
        if not self.entry_number:
            for attempt in range(5):
                try:
                    with transaction.atomic():
                        self.entry_number = self.generate_entry_number()
                        super().save(*args, **kwargs)
                        return
                except IntegrityError:
                    continue
            raise RuntimeError("Could not generate unique JournalEntry number after 5 attempts")
        super().save(*args, **kwargs)

    def validate_balance(self):
        """Ensure total debits equal total credits."""
        transactions = self.transactions.all()
        if not transactions.exists():
            raise ValueError('يجب أن يحتوي القيد على حركة واحدة على الأقل')

        total_debit = sum(t.amount for t in transactions if t.transaction_type == 'debit')
        total_credit = sum(t.amount for t in transactions if t.transaction_type == 'credit')

        if total_debit == 0 and total_credit == 0:
            raise ValueError('يجب أن يكون هناك مبلغ على الأقل')

        if total_debit != total_credit:
            raise ValueError(
                f'المجاميع غير متساوية: المدين = {total_debit}، الدائن = {total_credit}'
            )

    @transaction.atomic
    def post_entry(self):
        """Post the journal entry to update account balances.

        Wrapped in ``@transaction.atomic`` so that if any account balance
        update fails, the entire posting is rolled back — no partial updates.
        Locks both transaction rows and target account rows to prevent
        concurrent posting from corrupting balances.
        """
        if self.is_posted:
            raise ValueError('تم ترحيل هذا القيد مسبقاً')

        self.validate_balance()

        # Collect unique account IDs that will be updated
        account_ids = set()
        for txn in self.transactions.select_for_update().all():
            account_ids.add(txn.account_id)

        # Lock all target accounts before updating
        locked_accounts = {
            acc.id: acc.account_type
            for acc in Account.objects.filter(pk__in=account_ids).select_for_update()
        }

        # Apply balance updates using F() expressions
        for txn in self.transactions.all():
            acc_type = locked_accounts[txn.account_id]
            is_debit_type = acc_type in (AccountType.ASSET, AccountType.EXPENSE)

            if txn.transaction_type == 'debit':
                delta = txn.amount if is_debit_type else -txn.amount
            else:  # credit
                delta = -txn.amount if is_debit_type else txn.amount

            Account.objects.filter(pk=txn.account_id).update(
                current_balance=F('current_balance') + delta
            )

        self.is_posted = True
        self.save(update_fields=['is_posted', 'updated_at'])

    @transaction.atomic
    def reverse_entry(self):
        """Reverse (cancel) a posted journal entry.

        Locks both transaction rows and target account rows to prevent
        concurrent reversals from corrupting balances.
        """
        if not self.is_posted:
            raise ValueError('لا يمكن إلغاء قيد لم يتم ترحيله')

        # Collect unique account IDs that will be updated
        account_ids = set()
        for txn in self.transactions.select_for_update().all():
            account_ids.add(txn.account_id)

        # Lock all target accounts before updating
        locked_accounts = {
            acc.id: acc.account_type
            for acc in Account.objects.filter(pk__in=account_ids).select_for_update()
        }

        # Apply reverse balance updates using F() expressions
        for txn in self.transactions.all():
            acc_type = locked_accounts[txn.account_id]
            is_debit_type = acc_type in (AccountType.ASSET, AccountType.EXPENSE)

            if txn.transaction_type == 'debit':
                delta = -txn.amount if is_debit_type else txn.amount
            else:  # credit
                delta = txn.amount if is_debit_type else -txn.amount

            Account.objects.filter(pk=txn.account_id).update(
                current_balance=F('current_balance') + delta
            )

        self.is_posted = False
        self.save(update_fields=['is_posted', 'updated_at'])


class Transaction(models.Model):
    """
    Individual debit or credit line within a journal entry.
    Each transaction affects exactly one account.
    """

    TRANSACTION_TYPE_CHOICES = (
        ('debit', 'مدين'),
        ('credit', 'دائن'),
    )

    journal_entry = models.ForeignKey(
        JournalEntry,
        on_delete=models.CASCADE,
        related_name='transactions',
        verbose_name='قيد اليومية',
    )
    account = models.ForeignKey(
        Account,
        on_delete=models.PROTECT,
        related_name='transactions',
        verbose_name='الحساب',
    )
    transaction_type = models.CharField(
        max_length=10,
        choices=TRANSACTION_TYPE_CHOICES,
        verbose_name='نوع الحركة',
    )
    amount = models.DecimalField(
        max_digits=16,
        decimal_places=2,
        verbose_name='المبلغ',
        help_text='المبلغ بالريال السعودي',
    )
    description = models.CharField(
        max_length=255,
        blank=True,
        default='',
        verbose_name='الوصف',
    )

    class Meta:
        verbose_name = 'حركة مالية'
        verbose_name_plural = 'الحركات المالية'
        ordering = ['id']

    def __str__(self):
        return f'{self.journal_entry.entry_number} | {self.account.code} | {self.get_transaction_type_display()} | {self.amount}'

    def clean(self):
        """Validate transaction amount."""
        from django.core.exceptions import ValidationError
        if self.amount <= 0:
            raise ValidationError('المبلغ يجب أن يكون أكبر من صفر')
