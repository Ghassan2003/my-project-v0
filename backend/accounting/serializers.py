"""
Serializers for the Accounting module - Phase 4.
Handles Account, JournalEntry, and Transaction data transformation.
"""

from rest_framework import serializers
from django.db import transaction as db_transaction
from .models import Account, JournalEntry, Transaction, AccountType


# =============================================
# Account Serializers
# =============================================

class AccountListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing accounts."""

    account_type_display = serializers.CharField(
        source='get_account_type_display', read_only=True
    )
    has_children = serializers.SerializerMethodField()
    parent_name = serializers.CharField(
        source='parent.name', read_only=True, default=None
    )

    class Meta:
        model = Account
        fields = (
            'id', 'code', 'name', 'name_en', 'account_type',
            'account_type_display', 'parent', 'parent_name',
            'current_balance', 'is_active', 'has_children',
        )
        read_only_fields = ('id', 'current_balance')

    def get_has_children(self, obj):
        return getattr(obj, 'children_count', 0) > 0


class AccountDetailSerializer(AccountListSerializer):
    """Detailed account serializer with full info."""

    children = serializers.SerializerMethodField()

    class Meta(AccountListSerializer.Meta):
        fields = AccountListSerializer.Meta.fields + (
            'description', 'children', 'created_at', 'updated_at',
        )

    def get_children(self, obj):
        children = obj.children.all()
        return AccountListSerializer(children, many=True).data


class AccountCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating a new account."""

    class Meta:
        model = Account
        fields = ('code', 'name', 'name_en', 'account_type', 'parent', 'description')

    def validate_code(self, value):
        if Account.objects.filter(code=value).exists():
            raise serializers.ValidationError('رمز الحساب موجود مسبقاً')
        return value

    def validate_parent(self, value):
        if value is None:
            return value
        if hasattr(self, 'instance') and self.instance and value.pk == self.instance.pk:
            raise serializers.ValidationError('لا يمكن أن يكون الحساب أباً لنفسه')
        seen = set()
        current = value
        while current is not None:
            if hasattr(self, 'instance') and self.instance and current.pk == self.instance.pk:
                raise serializers.ValidationError('يوجد مرجع دائري في التسلسل الهرمي للحسابات')
            if current.pk in seen:
                raise serializers.ValidationError('يوجد مرجع دائري في التسلسل الهرمي للحسابات')
            seen.add(current.pk)
            current = current.parent if hasattr(current, 'parent') else None
        return value

    def validate(self, attrs):
        parent = attrs.get('parent')
        account_type = attrs.get('account_type')
        if parent and account_type and parent.account_type != account_type:
            raise serializers.ValidationError(
                {'account_type': 'نوع الحساب يجب أن يطابق الحساب الأب (%s)' % parent.get_account_type_display()}
            )
        return attrs


class AccountUpdateSerializer(serializers.ModelSerializer):
    """Serializer for updating account info."""

    class Meta:
        model = Account
        fields = ('name', 'name_en', 'parent', 'description', 'is_active')

    def validate(self, attrs):
        parent = attrs.get('parent')
        # For update, fall back to instance fields if not in attrs
        if parent is None and hasattr(self, 'instance') and self.instance:
            parent = self.instance.parent
        # account_type is not in update fields, get from instance
        account_type = None
        if hasattr(self, 'instance') and self.instance:
            account_type = self.instance.account_type
        if parent and account_type and parent.account_type != account_type:
            raise serializers.ValidationError(
                {'parent': 'نوع الحساب يجب أن يطابق الحساب الأب (%s)' % parent.get_account_type_display()}
            )
        return attrs


# =============================================
# Transaction Serializers
# =============================================

class TransactionSerializer(serializers.ModelSerializer):
    """Serializer for individual transactions."""

    account_code = serializers.CharField(source='account.code', read_only=True)
    account_name = serializers.CharField(source='account.name', read_only=True)
    transaction_type_display = serializers.CharField(
        source='get_transaction_type_display', read_only=True
    )

    class Meta:
        model = Transaction
        fields = (
            'id', 'account', 'account_code', 'account_name',
            'transaction_type', 'transaction_type_display',
            'amount', 'description',
        )
        read_only_fields = ('id', 'account_code', 'account_name', 'transaction_type_display')


class TransactionCreateSerializer(serializers.ModelSerializer):
    """Serializer for creating transactions within a journal entry."""

    class Meta:
        model = Transaction
        fields = ('account', 'transaction_type', 'amount', 'description')

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError('المبلغ يجب أن يكون أكبر من صفر')
        return value


# =============================================
# Journal Entry Serializers
# =============================================

class JournalEntryListSerializer(serializers.ModelSerializer):
    """Lightweight serializer for listing journal entries."""

    entry_type_display = serializers.CharField(
        source='get_entry_type_display', read_only=True
    )
    total_debit = serializers.SerializerMethodField()
    total_credit = serializers.SerializerMethodField()
    created_by_name = serializers.CharField(
        source='created_by.username', read_only=True, default=''
    )

    class Meta:
        model = JournalEntry
        fields = (
            'id', 'entry_number', 'description', 'entry_type',
            'entry_type_display', 'entry_date', 'is_posted',
            'total_debit', 'total_credit', 'reference',
            'created_by_name', 'created_at',
        )
        read_only_fields = ('id', 'entry_number', 'created_at')

    def get_total_debit(self, obj):
        annotated = getattr(obj, '_annotated_total_debit', None)
        if annotated is not None:
            return annotated
        return sum(t.amount for t in obj.transactions.all() if t.transaction_type == 'debit')

    def get_total_credit(self, obj):
        annotated = getattr(obj, '_annotated_total_credit', None)
        if annotated is not None:
            return annotated
        return sum(t.amount for t in obj.transactions.all() if t.transaction_type == 'credit')


class JournalEntryDetailSerializer(JournalEntryListSerializer):
    """Detailed serializer with transactions."""

    transactions = TransactionSerializer(many=True, read_only=True)

    class Meta(JournalEntryListSerializer.Meta):
        fields = JournalEntryListSerializer.Meta.fields + (
            'transactions', 'updated_at', 'sales_order',
        )


class CreateJournalEntrySerializer(serializers.ModelSerializer):
    """
    Serializer for creating a journal entry with transactions.
    Validates that total debits equal total credits.
    """

    transactions = TransactionCreateSerializer(many=True)

    class Meta:
        model = JournalEntry
        fields = ('description', 'reference', 'entry_date', 'entry_type', 'transactions')

    def validate_transactions(self, value):
        if not value or len(value) < 2:
            raise serializers.ValidationError(
                'يجب أن يحتوي القيد على حركتين ماليتين على الأقل (قيد مزدوج)'
            )
        return value

    def validate(self, attrs):
        transactions = attrs.get('transactions', [])
        total_debit = sum(
            t['amount'] for t in transactions if t['transaction_type'] == 'debit'
        )
        total_credit = sum(
            t['amount'] for t in transactions if t['transaction_type'] == 'credit'
        )

        if total_debit == 0:
            raise serializers.ValidationError('يجب أن يكون هناك حركة مدينة واحدة على الأقل')
        if total_credit == 0:
            raise serializers.ValidationError('يجب أن يكون هناك حركة دائنة واحدة على الأقل')
        if total_debit != total_credit:
            raise serializers.ValidationError(
                f'المجاميع غير متساوية: المدين = {total_debit}، الدائن = {total_credit}'
            )

        return attrs

    @db_transaction.atomic
    def create(self, validated_data):
        transactions_data = validated_data.pop('transactions', [])
        entry = JournalEntry.objects.create(
            **validated_data,
            created_by=self.context['request'].user,
        )

        for txn_data in transactions_data:
            Transaction.objects.create(
                journal_entry=entry,
                **txn_data,
            )

        return entry

    @db_transaction.atomic
    def update(self, instance, validated_data):
        transactions_data = validated_data.pop('transactions', None)

        # Update entry fields
        instance.description = validated_data.get('description', instance.description)
        instance.reference = validated_data.get('reference', instance.reference)
        instance.entry_date = validated_data.get('entry_date', instance.entry_date)
        instance.entry_type = validated_data.get('entry_type', instance.entry_type)
        instance.save()

        # Update transactions if provided
        if transactions_data is not None:
            # Remove existing transactions
            instance.transactions.all().delete()
            # Create new transactions
            for txn_data in transactions_data:
                Transaction.objects.create(
                    journal_entry=instance,
                    **txn_data,
                )

        return instance


# =============================================
# Financial Report Serializers
# =============================================

class AccountBalanceSerializer(serializers.Serializer):
    """Serializer for account balance in reports."""

    account_code = serializers.CharField()
    account_name = serializers.CharField()
    account_type = serializers.CharField()
    balance = serializers.DecimalField(max_digits=16, decimal_places=2)


class FinancialReportSerializer(serializers.Serializer):
    """Serializer for income statement data."""

    total_income = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_expenses = serializers.DecimalField(max_digits=16, decimal_places=2)
    net_profit = serializers.DecimalField(max_digits=16, decimal_places=2)
    income_accounts = AccountBalanceSerializer(many=True)
    expense_accounts = AccountBalanceSerializer(many=True)


class BalanceSheetSerializer(serializers.Serializer):
    """Serializer for balance sheet data."""

    total_assets = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_liabilities = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_equity = serializers.DecimalField(max_digits=16, decimal_places=2)
    asset_accounts = AccountBalanceSerializer(many=True)
    liability_accounts = AccountBalanceSerializer(many=True)
    equity_accounts = AccountBalanceSerializer(many=True)


class AccountingStatsSerializer(serializers.Serializer):
    """Serializer for accounting dashboard statistics."""

    total_accounts = serializers.IntegerField()
    active_accounts = serializers.IntegerField()
    total_journal_entries = serializers.IntegerField()
    posted_entries = serializers.IntegerField()
    pending_entries = serializers.IntegerField()
    total_income = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_expenses = serializers.DecimalField(max_digits=16, decimal_places=2)
    net_profit = serializers.DecimalField(max_digits=16, decimal_places=2)


# =============================================
# Trial Balance Serializers
# =============================================

class TrialBalanceAccountSerializer(serializers.Serializer):
    """Serializer for a single account row in trial balance."""

    account_code = serializers.CharField()
    account_name = serializers.CharField()
    account_type = serializers.CharField()
    total_debit = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_credit = serializers.DecimalField(max_digits=16, decimal_places=2)
    balance = serializers.DecimalField(max_digits=16, decimal_places=2)
    balance_type = serializers.CharField()


class TrialBalanceSerializer(serializers.Serializer):
    """Serializer for trial balance report."""

    date_from = serializers.DateField(required=False, allow_null=True)
    date_to = serializers.DateField(required=False, allow_null=True)
    accounts = TrialBalanceAccountSerializer(many=True)
    grand_total_debit = serializers.DecimalField(max_digits=16, decimal_places=2)
    grand_total_credit = serializers.DecimalField(max_digits=16, decimal_places=2)


# =============================================
# General Ledger Serializers
# =============================================

class GeneralLedgerAccountSerializer(serializers.Serializer):
    """Serializer for account info in general ledger."""

    account_id = serializers.IntegerField()
    account_code = serializers.CharField()
    account_name = serializers.CharField()
    account_type = serializers.CharField()
    opening_balance = serializers.DecimalField(max_digits=16, decimal_places=2)


class GeneralLedgerEntrySerializer(serializers.Serializer):
    """Serializer for a single entry line in general ledger."""

    entry_number = serializers.CharField()
    entry_date = serializers.DateField()
    description = serializers.CharField()
    debit_amount = serializers.DecimalField(max_digits=16, decimal_places=2)
    credit_amount = serializers.DecimalField(max_digits=16, decimal_places=2)
    running_balance = serializers.DecimalField(max_digits=16, decimal_places=2)


class GeneralLedgerSerializer(serializers.Serializer):
    """Serializer for general ledger report."""

    account = GeneralLedgerAccountSerializer()
    date_from = serializers.DateField(required=False, allow_null=True)
    date_to = serializers.DateField(required=False, allow_null=True)
    entries = GeneralLedgerEntrySerializer(many=True)
    closing_balance = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_debit = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_credit = serializers.DecimalField(max_digits=16, decimal_places=2)


# =============================================
# Cash Flow Statement Serializers
# =============================================

class CashFlowItemSerializer(serializers.Serializer):
    """Serializer for a single item in cash flow section."""

    account_code = serializers.CharField()
    account_name = serializers.CharField()
    amount = serializers.DecimalField(max_digits=16, decimal_places=2)


class CashFlowSectionSerializer(serializers.Serializer):
    """Serializer for a section in cash flow (operating/investing/financing)."""

    items = CashFlowItemSerializer(many=True)
    net_amount = serializers.DecimalField(max_digits=16, decimal_places=2)


class CashFlowStatementSerializer(serializers.Serializer):
    """Serializer for cash flow statement report."""

    date_from = serializers.DateField(required=False, allow_null=True)
    date_to = serializers.DateField(required=False, allow_null=True)
    operating_activities = CashFlowSectionSerializer()
    investing_activities = CashFlowSectionSerializer()
    financing_activities = CashFlowSectionSerializer()
    net_change_in_cash = serializers.DecimalField(max_digits=16, decimal_places=2)


# =============================================
# VAT Return Serializers
# =============================================

class VATReturnSerializer(serializers.Serializer):
    """Serializer for VAT return report."""

    month = serializers.IntegerField()
    year = serializers.IntegerField()
    total_output_vat = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_input_vat = serializers.DecimalField(max_digits=16, decimal_places=2)
    net_vat_payable = serializers.DecimalField(max_digits=16, decimal_places=2)
    sales_invoices_count = serializers.IntegerField()
    purchase_invoices_count = serializers.IntegerField()


# =============================================
# AR / AP Aging Serializers
# =============================================

class ARAgingCustomerSerializer(serializers.Serializer):
    """Serializer for a single customer in AR aging report."""

    customer_id = serializers.IntegerField()
    customer_name = serializers.CharField()
    current = serializers.DecimalField(max_digits=16, decimal_places=2)
    days_1_30 = serializers.DecimalField(max_digits=16, decimal_places=2)
    days_31_60 = serializers.DecimalField(max_digits=16, decimal_places=2)
    days_61_90 = serializers.DecimalField(max_digits=16, decimal_places=2)
    days_over_90 = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_outstanding = serializers.DecimalField(max_digits=16, decimal_places=2)
    orders_count = serializers.IntegerField()


class ARAgingSerializer(serializers.Serializer):
    """Serializer for AR aging report."""

    report_date = serializers.DateField()
    customers = ARAgingCustomerSerializer(many=True)
    grand_total_current = serializers.DecimalField(max_digits=16, decimal_places=2)
    grand_total_days_1_30 = serializers.DecimalField(max_digits=16, decimal_places=2)
    grand_total_days_31_60 = serializers.DecimalField(max_digits=16, decimal_places=2)
    grand_total_days_61_90 = serializers.DecimalField(max_digits=16, decimal_places=2)
    grand_total_days_over_90 = serializers.DecimalField(max_digits=16, decimal_places=2)
    grand_total_outstanding = serializers.DecimalField(max_digits=16, decimal_places=2)


class APAgingSupplierSerializer(serializers.Serializer):
    """Serializer for a single supplier in AP aging report."""

    supplier_id = serializers.IntegerField()
    supplier_name = serializers.CharField()
    current = serializers.DecimalField(max_digits=16, decimal_places=2)
    days_1_30 = serializers.DecimalField(max_digits=16, decimal_places=2)
    days_31_60 = serializers.DecimalField(max_digits=16, decimal_places=2)
    days_61_90 = serializers.DecimalField(max_digits=16, decimal_places=2)
    days_over_90 = serializers.DecimalField(max_digits=16, decimal_places=2)
    total_outstanding = serializers.DecimalField(max_digits=16, decimal_places=2)
    orders_count = serializers.IntegerField()


class APAgingSerializer(serializers.Serializer):
    """Serializer for AP aging report."""

    report_date = serializers.DateField()
    suppliers = APAgingSupplierSerializer(many=True)
    grand_total_current = serializers.DecimalField(max_digits=16, decimal_places=2)
    grand_total_days_1_30 = serializers.DecimalField(max_digits=16, decimal_places=2)
    grand_total_days_31_60 = serializers.DecimalField(max_digits=16, decimal_places=2)
    grand_total_days_61_90 = serializers.DecimalField(max_digits=16, decimal_places=2)
    grand_total_days_over_90 = serializers.DecimalField(max_digits=16, decimal_places=2)
    grand_total_outstanding = serializers.DecimalField(max_digits=16, decimal_places=2)
