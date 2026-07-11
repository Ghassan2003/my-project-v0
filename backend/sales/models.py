import logging

"""
Models for the Sales module: Product, Customer, SalesOrder, SalesOrderItem, SalesReturn, DeliveryOrder.
Handles product catalog, customer management, order processing, returns, and delivery tracking.
"""

from decimal import Decimal, ROUND_HALF_UP

from django.db import models, transaction, IntegrityError
from django.utils import timezone

logger = logging.getLogger(__name__)


def _today():
    return timezone.now().date()


# =============================================
# Shared Choices
# =============================================

PAYMENT_TERMS_CHOICES = (
    ('immediate', 'دفع فوري'),
    ('net15', 'خلال 15 يوم'),
    ('net30', 'خلال 30 يوم'),
    ('net60', 'خلال 60 يوم'),
    ('net90', 'خلال 90 يوم'),
)

CUSTOMER_TYPE_CHOICES = (
    ('individual', 'فرد'),
    ('company', 'شركة'),
    ('startup', 'مشروع ناشئ'),
)

PRODUCT_CATEGORY_CHOICES = (
    ('goods', 'سلع'),
    ('services', 'خدمات'),
    ('digital', 'رقمي'),
    ('subscription', 'اشتراك'),
)


class Product(models.Model):
    """
    Lightweight product catalog for startup ERP.
    Replaces the deleted inventory module with a simple product registry.
    Startups can manage products without the complexity of full inventory/warehouse tracking.
    """

    name = models.CharField(
        max_length=255,
        verbose_name='اسم المنتج',
        db_index=True,
    )
    sku = models.CharField(
        max_length=100,
        unique=True,
        blank=True,
        default='',
        verbose_name='رمز المنتج (SKU)',
        db_index=True,
    )
    description = models.TextField(
        blank=True,
        default='',
        verbose_name='الوصف',
    )
    category = models.CharField(
        max_length=20,
        choices=PRODUCT_CATEGORY_CHOICES,
        default='goods',
        verbose_name='التصنيف',
    )
    unit_price = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=Decimal('0'),
        verbose_name='سعر الوحدة',
    )
    unit = models.CharField(
        max_length=20,
        default='piece',
        verbose_name='الوحدة',
        help_text='piece, kg, meter, hour, etc.',
    )
    is_active = models.BooleanField(
        default=True,
        verbose_name='نشط',
        db_index=True,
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
        verbose_name = 'منتج'
        verbose_name_plural = 'المنتجات'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.name} ({self.sku})' if self.sku else self.name


class Customer(models.Model):
    """Customer model for managing client information."""

    name = models.CharField(
        max_length=255,
        verbose_name='اسم العميل',
        db_index=True,
    )
    email = models.EmailField(
        blank=True,
        default='',
        verbose_name='البريد الإلكتروني',
        db_index=True,
    )
    phone = models.CharField(
        max_length=30,
        blank=True,
        default='',
        verbose_name='رقم الهاتف',
    )
    address = models.TextField(
        blank=True,
        default='',
        verbose_name='العنوان',
    )
    city = models.CharField(
        max_length=100,
        blank=True,
        default='',
        verbose_name='المدينة',
    )
    country = models.CharField(
        max_length=100,
        blank=True,
        default='',
        verbose_name='البلد',
    )
    credit_limit = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        verbose_name='الحد الائتماني',
    )
    payment_terms = models.CharField(
        max_length=20,
        choices=PAYMENT_TERMS_CHOICES,
        default='immediate',
        verbose_name='شروط الدفع',
    )
    tax_number = models.CharField(
        max_length=50,
        blank=True,
        default='',
        verbose_name='الرقم الضريبي',
    )
    customer_type = models.CharField(
        max_length=20,
        choices=CUSTOMER_TYPE_CHOICES,
        default='individual',
        verbose_name='نوع العميل',
    )
    notes = models.TextField(
        blank=True,
        default='',
        verbose_name='ملاحظات',
    )
    is_active = models.BooleanField(
        default=True,
        verbose_name='نشط',
        db_index=True,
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
        verbose_name = 'عميل'
        verbose_name_plural = 'العملاء'
        ordering = ['-created_at']

    def __str__(self):
        return self.name

    def soft_delete(self):
        self.is_active = False
        self.save(update_fields=['is_active', 'updated_at'])

    def restore(self):
        self.is_active = True
        self.save(update_fields=['is_active', 'updated_at'])

    @property
    def outstanding_balance(self):
        """Calculate sum of unpaid invoice amounts for this customer."""
        try:
            from invoicing.models import Invoice
            total = Invoice.objects.filter(
                customer=self,
                invoice_type='sales',
                payment_status__in=['unpaid', 'partially_paid'],
                status__in=['sent', 'accepted', 'partially_paid'],
            ).aggregate(
                balance=models.Sum(
                    models.F('total_amount') - models.F('paid_amount'),
                    output_field=models.DecimalField(max_digits=14, decimal_places=2)
                )
            )['balance']
            return total if total is not None else Decimal('0')
        except Exception as e:
            logger.warning('Failed to calculate outstanding_balance: %s', e, exc_info=True)
            return Decimal('0')

    @property
    def credit_utilization_percent(self):
        """Calculate credit utilization percentage."""
        if self.credit_limit > 0:
            return (self.outstanding_balance / self.credit_limit * 100).quantize(
                Decimal('0.01'), rounding=ROUND_HALF_UP
            )
        return Decimal('0')


class SalesOrder(models.Model):
    """Sales order model with status tracking."""

    STATUS_CHOICES = (
        ('draft', 'مسودة'),
        ('confirmed', 'مؤكد'),
        ('shipped', 'تم الشحن'),
        ('partially_shipped', 'شحن جزئي'),
        ('delivered', 'تم التسليم'),
        ('cancelled', 'ملغي'),
    )

    order_number = models.CharField(
        max_length=50,
        unique=True,
        verbose_name='رقم الأمر',
        db_index=True,
        editable=False,
    )
    customer = models.ForeignKey(
        Customer,
        on_delete=models.PROTECT,
        related_name='orders',
        verbose_name='العميل',
    )
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default='draft',
        verbose_name='الحالة',
        db_index=True,
    )
    order_date = models.DateField(
        default=_today,
        verbose_name='تاريخ الأمر',
        db_index=True,
    )
    total_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        verbose_name='الإجمالي',
    )
    payment_terms = models.CharField(
        max_length=20,
        choices=PAYMENT_TERMS_CHOICES,
        default='immediate',
        verbose_name='شروط الدفع',
    )
    due_date = models.DateField(
        null=True,
        blank=True,
        verbose_name='تاريخ الاستحقاق',
    )
    discount_percent = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=0,
        verbose_name='نسبة الخصم',
    )
    discount_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        verbose_name='مبلغ الخصم',
    )
    vat_percent = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=15,
        verbose_name='نسبة الضريبة',
    )
    vat_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        verbose_name='مبلغ الضريبة',
    )
    shipping_address = models.TextField(
        blank=True,
        default='',
        verbose_name='عنوان الشحن',
    )
    notes = models.TextField(
        blank=True,
        default='',
        verbose_name='ملاحظات',
    )
    created_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        verbose_name='أنشئ بواسطة',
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
        verbose_name = 'أمر بيع'
        verbose_name_plural = 'أوامر البيع'
        ordering = ['-created_at']
        permissions = [
            ('confirm_order', 'Can confirm sales orders'),
            ('cancel_order', 'Can cancel sales orders'),
            ('change_status', 'Can change order status'),
        ]

    def __str__(self):
        return f'{self.order_number} - {self.customer.name}'

    def generate_order_number(self):
        """Generate a unique order number: SO-YYYYMMDD-XXXX.

        IMPORTANT: Must be called inside ``transaction.atomic()`` so that
        the ``select_for_update`` row lock is effective.
        """
        today = timezone.now().strftime('%Y%m%d')
        # Lock the last row for today to serialize concurrent number generation
        last_order = SalesOrder.objects.filter(
            order_number__startswith=f'SO-{today}'
        ).select_for_update().order_by('-order_number').first()

        if last_order:
            # Extract the sequence number and increment
            try:
                seq = int(last_order.order_number.split('-')[-1]) + 1
            except (ValueError, IndexError):
                seq = 1
        else:
            seq = 1

        return f'SO-{today}-{seq:04d}'

    @transaction.atomic
    def save(self, *args, **kwargs):
        """Auto-generate order number if not set."""
        if not self.order_number:
            for attempt in range(5):
                try:
                    self.order_number = self.generate_order_number()
                    super().save(*args, **kwargs)
                    return
                except IntegrityError:
                    continue
            raise RuntimeError("Could not generate unique SalesOrder number after 5 attempts")
        super().save(*args, **kwargs)

    def calculate_totals(self):
        """Recalculate discount, vat, and total amounts."""
        subtotal = sum((item.subtotal for item in self.items.all()), Decimal('0'))
        self.discount_amount = (subtotal * self.discount_percent / 100).quantize(
            Decimal('0.01'), rounding=ROUND_HALF_UP
        )
        after_discount = subtotal - self.discount_amount
        self.vat_amount = (after_discount * self.vat_percent / 100).quantize(
            Decimal('0.01'), rounding=ROUND_HALF_UP
        )
        self.total_amount = (after_discount + self.vat_amount).quantize(
            Decimal('0.01'), rounding=ROUND_HALF_UP
        )
        self.save(update_fields=[
            'discount_amount', 'vat_amount', 'total_amount', 'updated_at'
        ])
        return self.total_amount

    def calculate_total(self):
        """Recalculate total amount from order items (backward compatible)."""
        # Backward-compatible: return the raw subtotal (without VAT/discount)
        subtotal = sum((item.subtotal for item in self.items.all()), Decimal('0'))
        return subtotal.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

    @transaction.atomic
    def confirm_order(self):
        """Confirm the order with credit limit check."""
        if self.status != 'draft':
            raise ValueError('يمكن تأكيد الأوامر في حالة "مسودة" فقط')

        # Recalculate totals first
        self.calculate_totals()

        # Check customer credit limit
        if self.customer.credit_limit > 0:
            outstanding = self.customer.outstanding_balance
            if outstanding + self.total_amount > self.customer.credit_limit:
                raise ValueError(
                    'تم تجاوز الحد الائتماني للعميل. '
                    f'الرصيد المستحق: {outstanding}, '
                    f'إجمالي الأمر: {self.total_amount}, '
                    f'الحد الائتماني: {self.customer.credit_limit}'
                )

        self.status = 'confirmed'
        self.save(update_fields=['status', 'updated_at'])

    @transaction.atomic
    def cancel_order(self):
        """Cancel the order."""
        if self.status not in ('draft', 'confirmed'):
            raise ValueError('يمكن إلغاء الأوامر في حالة "مسودة" أو "مؤكد" فقط')

        self.status = 'cancelled'
        self.save(update_fields=['status', 'updated_at'])

    def change_status(self, new_status):
        """Change order status with validation."""
        valid_transitions = {
            'draft': ['confirmed', 'cancelled'],
            'confirmed': ['shipped', 'partially_shipped', 'cancelled'],
            'shipped': ['delivered', 'partially_shipped'],
            'partially_shipped': ['shipped', 'delivered'],
            'delivered': [],
            'cancelled': [],
        }

        if new_status not in valid_transitions.get(self.status, []):
            raise ValueError(
                f'لا يمكن الانتقال من "{self.get_status_display()}" إلى '
                f'"{dict(self.STATUS_CHOICES).get(new_status, new_status)}"'
            )

        # Special handling for confirm and cancel
        if new_status == 'confirmed':
            self.confirm_order()
        elif new_status == 'cancelled':
            self.cancel_order()
        else:
            self.status = new_status
            self.save(update_fields=['status', 'updated_at'])


class SalesOrderItem(models.Model):
    """Individual line item within a sales order."""

    order = models.ForeignKey(
        SalesOrder,
        on_delete=models.CASCADE,
        related_name='items',
        verbose_name='أمر البيع',
    )
    product_name = models.CharField(
        max_length=255,
        verbose_name='اسم المنتج',
        db_index=True,
    )
    quantity = models.PositiveIntegerField(
        verbose_name='الكمية',
    )
    unit_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        verbose_name='سعر الوحدة',
        help_text='السعر عند إنشاء الأمر',
    )
    subtotal = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        verbose_name='الإجمالي الفرعي',
    )

    class Meta:
        verbose_name = 'بند أمر بيع'
        verbose_name_plural = 'بنود أوامر البيع'

    def __str__(self):
        return f'{self.product_name} x {self.quantity}'

    def save(self, *args, **kwargs):
        """Auto-calculate subtotal before saving."""
        self.subtotal = self.quantity * self.unit_price
        super().save(*args, **kwargs)


class SalesReturn(models.Model):
    """Sales return model for handling product returns and refunds."""

    RETURN_REASON_CHOICES = (
        ('damaged', 'تالف'),
        ('wrong_item', 'منتج خاطئ'),
        ('changed_mind', 'تغيير الرأي'),
        ('defective', 'معيب'),
        ('other', 'أخرى'),
    )

    RETURN_STATUS_CHOICES = (
        ('requested', 'مطلوب'),
        ('approved', 'معتمد'),
        ('processed', 'تمت المعالجة'),
        ('rejected', 'مرفوض'),
        ('cancelled', 'ملغي'),
    )

    REFUND_METHOD_CHOICES = (
        ('cash', 'نقدي'),
        ('credit', 'رصيد'),
        ('bank_transfer', 'تحويل بنكي'),
    )

    return_number = models.CharField(
        max_length=50,
        unique=True,
        verbose_name='رقم الإرجاع',
        db_index=True,
        editable=False,
    )
    sales_order = models.ForeignKey(
        SalesOrder,
        on_delete=models.PROTECT,
        related_name='returns',
        verbose_name='أمر البيع',
    )
    customer = models.ForeignKey(
        Customer,
        on_delete=models.PROTECT,
        related_name='returns',
        verbose_name='العميل',
    )
    return_date = models.DateField(
        default=_today,
        verbose_name='تاريخ الإرجاع',
        db_index=True,
    )
    reason = models.CharField(
        max_length=20,
        choices=RETURN_REASON_CHOICES,
        verbose_name='سبب الإرجاع',
    )
    status = models.CharField(
        max_length=20,
        choices=RETURN_STATUS_CHOICES,
        default='requested',
        verbose_name='الحالة',
        db_index=True,
    )
    items = models.JSONField(
        default=list,
        verbose_name='المنتجات المرتجعة',
        help_text='قائمة المنتجات المرتجعة: product_name, quantity, unit_price',
    )
    total_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=0,
        verbose_name='إجمالي المبلغ',
    )
    refund_method = models.CharField(
        max_length=20,
        choices=REFUND_METHOD_CHOICES,
        default='credit',
        verbose_name='طريقة الاسترداد',
    )
    processed_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        verbose_name='تمت المعالجة بواسطة',
    )
    notes = models.TextField(
        blank=True,
        default='',
        verbose_name='ملاحظات',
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
        verbose_name = 'إرجاع مبيعات'
        verbose_name_plural = 'إرجاعات المبيعات'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.return_number} - {self.customer.name}'

    def generate_return_number(self):
        """Generate a unique return number: RTN-YYYYMMDD-XXXX.

        IMPORTANT: Must be called inside ``transaction.atomic()`` so that
        the ``select_for_update`` row lock is effective.
        """
        today = timezone.now().strftime('%Y%m%d')
        # Lock the last row for today to serialize concurrent number generation
        last_return = SalesReturn.objects.filter(
            return_number__startswith=f'RTN-{today}'
        ).select_for_update().order_by('-return_number').first()

        if last_return:
            try:
                seq = int(last_return.return_number.split('-')[-1]) + 1
            except (ValueError, IndexError):
                seq = 1
        else:
            seq = 1

        return f'RTN-{today}-{seq:04d}'

    @transaction.atomic
    def save(self, *args, **kwargs):
        """Auto-generate return number and calculate total_amount from items."""
        if not self.return_number:
            for attempt in range(5):
                try:
                    self.return_number = self.generate_return_number()
                    # Calculate total_amount from items JSON
                    if self.items:
                        total = Decimal('0')
                        for item in self.items:
                            qty = Decimal(str(item.get('quantity', 0)))
                            price = Decimal(str(item.get('unit_price', 0)))
                            total += qty * price
                        self.total_amount = total.quantize(
                            Decimal('0.01'), rounding=ROUND_HALF_UP
                        )
                    super().save(*args, **kwargs)
                    return
                except IntegrityError:
                    continue
            raise RuntimeError('Could not generate unique SalesReturn number after 5 attempts')

        # Calculate total_amount from items JSON
        if self.items:
            total = Decimal('0')
            for item in self.items:
                qty = Decimal(str(item.get('quantity', 0)))
                price = Decimal(str(item.get('unit_price', 0)))
                total += qty * price
            self.total_amount = total.quantize(
                Decimal('0.01'), rounding=ROUND_HALF_UP
            )

        super().save(*args, **kwargs)

    @transaction.atomic
    def process_return(self, user):
        """Process an approved return - set status to processed."""
        if self.status != 'approved':
            raise ValueError('يمكن معالجة الإرجاعات في حالة "معتمد" فقط')

        self.status = 'processed'
        self.processed_by = user
        self.save(update_fields=['status', 'processed_by', 'updated_at'])

    @transaction.atomic
    def approve_return(self):
        """Approve a requested return."""
        if self.status != 'requested':
            raise ValueError('يمكن اعتماد الإرجاعات في حالة "مطلوب" فقط')

        self.status = 'approved'
        self.save(update_fields=['status', 'updated_at'])

    @transaction.atomic
    def reject_return(self):
        """Reject a requested return."""
        if self.status != 'requested':
            raise ValueError('يمكن رفض الإرجاعات في حالة "مطلوب" فقط')

        self.status = 'rejected'
        self.save(update_fields=['status', 'updated_at'])

    @transaction.atomic
    def cancel_return(self):
        """Cancel a return."""
        if self.status not in ('requested', 'approved'):
            raise ValueError('يمكن إلغاء الإرجاعات في حالة "مطلوب" أو "معتمد" فقط')

        self.status = 'cancelled'
        self.save(update_fields=['status', 'updated_at'])


class DeliveryOrder(models.Model):
    """Delivery order model for tracking shipments."""

    DELIVERY_STATUS_CHOICES = (
        ('pending', 'قيد الانتظار'),
        ('preparing', 'قيد التجهيز'),
        ('shipped', 'تم الشحن'),
        ('in_transit', 'قيد التوصيل'),
        ('delivered', 'تم التسليم'),
        ('cancelled', 'ملغي'),
    )

    delivery_number = models.CharField(
        max_length=50,
        unique=True,
        verbose_name='رقم التسليم',
        db_index=True,
        editable=False,
    )
    sales_order = models.ForeignKey(
        SalesOrder,
        on_delete=models.PROTECT,
        related_name='deliveries',
        verbose_name='أمر البيع',
    )
    customer = models.ForeignKey(
        Customer,
        on_delete=models.PROTECT,
        related_name='deliveries',
        verbose_name='العميل',
    )
    status = models.CharField(
        max_length=20,
        choices=DELIVERY_STATUS_CHOICES,
        default='pending',
        verbose_name='الحالة',
        db_index=True,
    )
    shipping_address = models.TextField(
        verbose_name='عنوان الشحن',
    )
    city = models.CharField(
        max_length=100,
        verbose_name='المدينة',
    )
    country = models.CharField(
        max_length=100,
        verbose_name='البلد',
    )
    carrier_name = models.CharField(
        max_length=255,
        blank=True,
        default='',
        verbose_name='اسم شركة الشحن',
    )
    tracking_number = models.CharField(
        max_length=255,
        blank=True,
        default='',
        verbose_name='رقم التتبع',
        db_index=True,
    )
    shipping_date = models.DateField(
        null=True,
        blank=True,
        verbose_name='تاريخ الشحن',
    )
    delivered_at = models.DateTimeField(
        null=True,
        blank=True,
        verbose_name='تاريخ التسليم',
    )
    notes = models.TextField(
        blank=True,
        default='',
        verbose_name='ملاحظات',
    )
    created_by = models.ForeignKey(
        'users.User',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        verbose_name='أنشئ بواسطة',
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
        verbose_name = 'أمر تسليم'
        verbose_name_plural = 'أوامر التسليم'
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.delivery_number} - {self.customer.name}'

    def generate_delivery_number(self):
        """Generate a unique delivery number: DO-YYYYMMDD-XXXX.

        IMPORTANT: Must be called inside ``transaction.atomic()`` so that
        the ``select_for_update`` row lock is effective.
        """
        today = timezone.now().strftime('%Y%m%d')
        # Lock the last row for today to serialize concurrent number generation
        last_delivery = DeliveryOrder.objects.filter(
            delivery_number__startswith=f'DO-{today}'
        ).select_for_update().order_by('-delivery_number').first()

        if last_delivery:
            try:
                seq = int(last_delivery.delivery_number.split('-')[-1]) + 1
            except (ValueError, IndexError):
                seq = 1
        else:
            seq = 1

        return f'DO-{today}-{seq:04d}'

    @transaction.atomic
    def save(self, *args, **kwargs):
        """Auto-generate delivery number if not set."""
        if not self.delivery_number:
            for attempt in range(5):
                try:
                    self.delivery_number = self.generate_delivery_number()
                    super().save(*args, **kwargs)
                    return
                except IntegrityError:
                    continue
            raise RuntimeError("Could not generate unique DeliveryOrder number after 5 attempts")
        super().save(*args, **kwargs)

    def change_status(self, new_status):
        """Change delivery status with validation."""
        valid_transitions = {
            'pending': ['preparing', 'cancelled'],
            'preparing': ['shipped', 'cancelled'],
            'shipped': ['in_transit'],
            'in_transit': ['delivered'],
            'delivered': [],
            'cancelled': [],
        }

        if new_status not in valid_transitions.get(self.status, []):
            raise ValueError(
                f'لا يمكن الانتقال من "{self.get_status_display()}" إلى '
                f'"{dict(self.DELIVERY_STATUS_CHOICES).get(new_status, new_status)}"'
            )

        self.status = new_status

        # Auto-set shipping_date when status changes to shipped
        if new_status == 'shipped' and not self.shipping_date:
            self.shipping_date = timezone.now().date()

        # Auto-set delivered_at when status changes to delivered
        if new_status == 'delivered' and not self.delivered_at:
            self.delivered_at = timezone.now()

        self.save(update_fields=[
            'status', 'shipping_date', 'delivered_at', 'updated_at'
        ])
