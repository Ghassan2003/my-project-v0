"""
اختبارات الوحدات البرمجية للمدفوعات.
Unit Tests for Payments Models.
"""

import pytest
from decimal import Decimal
from datetime import date


# =============================================
# اختبارات نموذج المدفوعات (Payments)
# =============================================


class TestPaymentAccountModel:
    """اختبارات نموذج الحساب المالي."""

    def test_create_payment_account(self, db):
        """اختبار إنشاء حساب مالي."""
        from payments.models import PaymentAccount
        account = PaymentAccount.objects.create(
            account_name='الحساب الجاري',
            account_type='bank_account',
            bank_name='البنك الأهلي',
            account_number='SA0380000000608010167519',
            iban='SA0380000000608010167519',
            current_balance=Decimal('50000.00'),
        )
        assert account.account_name == 'الحساب الجاري'
        assert account.account_type == 'bank_account'
        assert account.currency == 'SAR'
        assert account.is_active is True
        assert account.is_default is False

    def test_payment_account_str(self, db):
        """اختبار التمثيل النصي للحساب المالي."""
        from payments.models import PaymentAccount
        account = PaymentAccount.objects.create(
            account_name='الصندوق النقدي',
            account_type='cash_box',
        )
        text = str(account)
        assert 'الصندوق النقدي' in text
        assert 'صندوق نقدي' in text

    def test_payment_account_default_values(self, db):
        """اختبار القيم الافتراضية للحساب المالي."""
        from payments.models import PaymentAccount
        account = PaymentAccount.objects.create(
            account_name='حساب افتراضي',
            account_type='mobile_wallet',
        )
        assert account.bank_name == ''
        assert account.account_number == ''
        assert account.iban == ''
        assert account.currency == 'SAR'
        assert account.current_balance == Decimal('0')
        assert account.is_default is False
        assert account.is_active is True

    def test_payment_account_type_choices(self, db):
        """اختبار أنواع الحسابات المتاحة."""
        from payments.models import PaymentAccount
        types = ['bank_account', 'cash_box', 'mobile_wallet']
        for atype in types:
            account = PaymentAccount.objects.create(
                account_name=f'حساب {atype}',
                account_type=atype,
            )
            assert account.account_type == atype

    def test_payment_account_is_default_unique(self, db):
        """اختبار أن حساباً واحداً فقط يمكن أن يكون الافتراضي."""
        from payments.models import PaymentAccount
        acc1 = PaymentAccount.objects.create(
            account_name='حساب أول',
            account_type='bank_account',
            is_default=True,
        )
        acc2 = PaymentAccount.objects.create(
            account_name='حساب ثاني',
            account_type='bank_account',
            is_default=True,
        )
        acc1.refresh_from_db()
        # الحساب الأول لم يعد الافتراضي
        assert acc1.is_default is False
        assert acc2.is_default is True


class TestFinancialTransactionModel:
    """اختبارات نموذج العملية المالية."""

    def test_create_financial_transaction(self, db):
        """اختبار إنشاء عملية مالية."""
        from payments.models import PaymentAccount, FinancialTransaction
        account = PaymentAccount.objects.create(
            account_name='حساب اختبار',
            account_type='bank_account',
        )
        transaction = FinancialTransaction.objects.create(
            transaction_type='receipt',
            account=account,
            amount=Decimal('10000.00'),
            transaction_date=date(2024, 6, 1),
            payment_method='bank_transfer',
            status='completed',
        )
        assert transaction.transaction_type == 'receipt'
        assert transaction.amount == Decimal('10000.00')
        assert transaction.transaction_number.startswith('TRX-')
        assert transaction.currency == 'SAR'

    def test_financial_transaction_str(self, db):
        """اختبار التمثيل النصي للعملية المالية."""
        from payments.models import PaymentAccount, FinancialTransaction
        account = PaymentAccount.objects.create(
            account_name='الحساب',
            account_type='cash_box',
        )
        transaction = FinancialTransaction.objects.create(
            transaction_type='payment',
            account=account,
            amount=Decimal('5000.00'),
            transaction_date=date(2024, 6, 15),
            payment_method='cash',
        )
        text = str(transaction)
        assert transaction.transaction_number in text
        assert 'دفع' in text
        assert '5000' in text

    def test_financial_transaction_default_values(self, db):
        """اختبار القيم الافتراضية للعملية المالية."""
        from payments.models import PaymentAccount, FinancialTransaction
        account = PaymentAccount.objects.create(
            account_name='حساب',
            account_type='bank_account',
        )
        transaction = FinancialTransaction.objects.create(
            transaction_type='transfer',
            account=account,
            amount=Decimal('2000.00'),
            transaction_date=date(2024, 1, 1),
            payment_method='card',
        )
        assert transaction.currency == 'SAR'
        assert transaction.status == 'completed'
        assert transaction.cheque_number == ''

    def test_financial_transaction_type_choices(self, db):
        """اختبار أنواع العمليات المالية المتاحة."""
        from payments.models import FinancialTransaction
        types = ['receipt', 'payment', 'transfer', 'adjustment']
        for ttype in types:
            assert ttype in dict(FinancialTransaction.TRANSACTION_TYPE_CHOICES)


class TestChequeModel:
    """اختبارات نموذج الشيك."""

    def test_create_cheque(self, db):
        """اختبار إنشاء شيك."""
        from payments.models import Cheque
        cheque = Cheque.objects.create(
            cheque_number='CHK-2024-001',
            bank_name='البنك السعودي الفرنسي',
            amount=Decimal('25000.00'),
            due_date=date(2024, 7, 15),
            payer_name='شركة المورد',
            payee_name='شركتنا',
            cheque_type='incoming',
        )
        assert cheque.cheque_number == 'CHK-2024-001'
        assert cheque.amount == Decimal('25000.00')
        assert cheque.status == 'received'

    def test_cheque_str(self, db):
        """اختبار التمثيل النصي للشيك."""
        from payments.models import Cheque
        cheque = Cheque.objects.create(
            cheque_number='CHK-001',
            bank_name='بنك الراجحي',
            amount=Decimal('15000.00'),
            due_date=date(2024, 8, 1),
            payer_name='الشركة المرسلة',
            payee_name='الشركة المستلمة',
            cheque_type='outgoing',
        )
        text = str(cheque)
        assert 'CHK-001' in text
        assert 'الشركة المرسلة' in text
        assert '15000' in text

    def test_cheque_default_values(self, db):
        """اختبار القيم الافتراضية للشيك."""
        from payments.models import Cheque
        cheque = Cheque.objects.create(
            cheque_number='CHK-DEFAULT',
            bank_name='بنك',
            amount=Decimal('1000.00'),
            due_date=date(2024, 12, 1),
            payer_name='محرر',
            payee_name='مستفيد',
        )
        assert cheque.branch_name == ''
        assert cheque.notes == ''
        assert cheque.status == 'received'

    def test_cheque_type_choices(self, db):
        """اختبار أنواع الشيكات المتاحة."""
        from payments.models import Cheque
        types = ['incoming', 'outgoing']
        for ctype in types:
            cheque = Cheque.objects.create(
                cheque_number=f'CHK-{ctype}',
                bank_name='بنك',
                amount=Decimal('1000.00'),
                due_date=date(2024, 6, 1),
                payer_name='محرر',
                payee_name='مستفيد',
                cheque_type=ctype,
            )
            assert cheque.cheque_type == ctype


class TestReconciliationModel:
    """اختبارات نموذج التسوية."""

    def test_create_reconciliation(self, db):
        """اختبار إنشاء تسوية."""
        from payments.models import PaymentAccount, Reconciliation
        account = PaymentAccount.objects.create(
            account_name='حساب التسوية',
            account_type='bank_account',
        )
        recon = Reconciliation.objects.create(
            account=account,
            period_start=date(2024, 6, 1),
            period_end=date(2024, 6, 30),
            system_balance=Decimal('100000.00'),
            actual_balance=Decimal('100000.00'),
        )
        assert recon.reconciliation_number.startswith('REC-')
        assert recon.difference == Decimal('0')

    def test_reconciliation_auto_status_reconciled(self, db):
        """اختبار التغيير التلقائي للحالة إلى متوازن عند تطابق الأرصدة."""
        from payments.models import PaymentAccount, Reconciliation
        account = PaymentAccount.objects.create(
            account_name='حساب متوازن',
            account_type='bank_account',
        )
        recon = Reconciliation.objects.create(
            account=account,
            period_start=date(2024, 7, 1),
            period_end=date(2024, 7, 31),
            system_balance=Decimal('50000.00'),
            actual_balance=Decimal('50000.00'),
        )
        # يجب أن تكون الحالة تلقائياً "متوازن"
        assert recon.status == 'reconciled'

    def test_reconciliation_status_discrepancy(self, db):
        """اختبار حالة الفارق عند عدم تطابق الأرصدة."""
        from payments.models import PaymentAccount, Reconciliation
        account = PaymentAccount.objects.create(
            account_name='حساب غير متوازن',
            account_type='bank_account',
        )
        recon = Reconciliation.objects.create(
            account=account,
            period_start=date(2024, 8, 1),
            period_end=date(2024, 8, 31),
            system_balance=Decimal('50000.00'),
            actual_balance=Decimal('49500.00'),
        )
        # الحالة الافتراضية هي draft
        assert recon.status == 'draft'
        assert recon.difference == Decimal('-500.00')

    def test_reconciliation_str(self, db):
        """اختبار التمثيل النصي للتسوية."""
        from payments.models import PaymentAccount, Reconciliation
        account = PaymentAccount.objects.create(
            account_name='حساب رئيسي',
            account_type='bank_account',
        )
        recon = Reconciliation.objects.create(
            account=account,
            period_start=date(2024, 1, 1),
            period_end=date(2024, 1, 31),
            system_balance=Decimal('80000.00'),
            actual_balance=Decimal('80000.00'),
        )
        assert 'حساب رئيسي' in str(recon)
        assert recon.reconciliation_number in str(recon)

    def test_reconciliation_difference_property(self, db):
        """اختبار خاصية حساب فرق التسوية."""
        from payments.models import PaymentAccount, Reconciliation
        account = PaymentAccount.objects.create(
            account_name='حساب الفرق',
            account_type='bank_account',
        )
        # رصيد فعلي أكبر من رصيد النظام
        recon_positive = Reconciliation.objects.create(
            account=account,
            period_start=date(2024, 9, 1),
            period_end=date(2024, 9, 30),
            system_balance=Decimal('30000.00'),
            actual_balance=Decimal('30500.00'),
        )
        assert recon_positive.difference == Decimal('500.00')
