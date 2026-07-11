"""
Advanced PDF Report Engine for ERP System.
Generates professional reports for all modules with filters, headers, footers, and summaries.
"""
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm, mm
from reportlab.platypus import (
    SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer, 
    HRFlowable, PageBreak, KeepTogether
)
from io import BytesIO
from datetime import datetime

# Colors
PRIMARY = colors.Color(0.18, 0.47, 0.76)
SECONDARY = colors.Color(0.1, 0.55, 0.35)
ACCENT = colors.Color(0.85, 0.22, 0.22)
LIGHT_BLUE = colors.Color(0.93, 0.96, 1.0)
LIGHT_GREEN = colors.Color(0.9, 0.96, 0.9)
LIGHT_RED = colors.Color(1.0, 0.92, 0.92)
GRAY_BG = colors.Color(0.97, 0.97, 0.97)
DARK = colors.Color(0.15, 0.15, 0.2)

# Use Helvetica for English text (built-in, no registration needed)
FONT = 'Helvetica'

# Styles
STYLES = {
    'title': ParagraphStyle('Title', fontName=FONT, fontSize=20, textColor=DARK, spaceAfter=5, alignment=0),
    'subtitle': ParagraphStyle('Subtitle', fontName=FONT, fontSize=12, textColor=colors.gray, spaceAfter=15),
    'section': ParagraphStyle('Section', fontName=FONT, fontSize=14, textColor=PRIMARY, spaceAfter=8, spaceBefore=12),
    'normal': ParagraphStyle('Normal', fontName=FONT, fontSize=10, textColor=DARK),
    'small': ParagraphStyle('Small', fontName=FONT, fontSize=8, textColor=colors.gray),
    'bold': ParagraphStyle('Bold', fontName=FONT, fontSize=10, textColor=DARK),
    'total': ParagraphStyle('Total', fontName=FONT, fontSize=11, textColor=PRIMARY),
    'footer': ParagraphStyle('Footer', fontName=FONT, fontSize=7, textColor=colors.gray, alignment=0),
}

def format_number(val):
    """Format number with commas."""
    if val is None: return '0.00'
    try:
        return f'{float(val):,.2f}'
    except (ValueError, TypeError):
        return str(val)

def format_date(val):
    """Format date string."""
    if not val: return ''
    return str(val)

def build_table(data, col_widths, header_color=PRIMARY):
    """Build a styled table."""
    if not data:
        return Paragraph('No data available', STYLES['normal'])
    
    table = Table(data, colWidths=col_widths, repeatRows=1)
    style_cmds = [
        ('FONTNAME', (0, 0), (-1, -1), FONT),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('BACKGROUND', (0, 0), (-1, 0), header_color),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('ALIGN', (0, 0), (-1, 0), 'CENTER'),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.Color(0.85, 0.85, 0.85)),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, GRAY_BG]),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
    ]
    table.setStyle(TableStyle(style_cmds))
    return table

def add_page_header_footer(canvas, doc, title):
    """Add header and footer to each page."""
    canvas.saveState()
    # Header line
    canvas.setStrokeColor(PRIMARY)
    canvas.setLineWidth(1.5)
    canvas.line(2*cm, A4[1] - 1.8*cm, A4[0] - 2*cm, A4[1] - 1.8*cm)
    canvas.setFont(FONT, 8)
    canvas.setFillColor(colors.gray)
    canvas.drawString(2*cm, A4[1] - 1.5*cm, 'Riyada ERP - Enterprise Resource Planning')
    canvas.drawRightString(A4[0] - 2*cm, A4[1] - 1.5*cm, title)
    
    # Footer
    canvas.setStrokeColor(colors.Color(0.85, 0.85, 0.85))
    canvas.setLineWidth(0.5)
    canvas.line(2*cm, 1.5*cm, A4[0] - 2*cm, 1.5*cm)
    canvas.setFont(FONT, 7)
    canvas.drawString(2*cm, 0.8*cm, f'Printed: {datetime.now().strftime("%Y-%m-%d %H:%M")}')
    canvas.drawRightString(A4[0] - 2*cm, 0.8*cm, f'Page {doc.page}')
    canvas.restoreState()


# ====== MODULE REPORTS ======

def generate_sales_report(orders, filters=None):
    """Generate sales orders report PDF."""
    buffer = BytesIO()
    title = 'Sales Report'
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=2.5*cm, bottomMargin=2*cm,
                            leftMargin=2*cm, rightMargin=2*cm)
    
    elements = []
    elements.append(Paragraph(title, STYLES['title']))
    elements.append(Paragraph('Comprehensive sales orders report', STYLES['subtitle']))
    
    total_orders = len(orders)
    total_amount = sum(float(o.get('total_amount', 0) or 0) for o in orders)
    confirmed = sum(1 for o in orders if o.get('status') == 'confirmed')
    pending = sum(1 for o in orders if o.get('status') == 'pending')
    cancelled = sum(1 for o in orders if o.get('status') == 'cancelled')
    
    summary = [
        [Paragraph('<b>Total Orders</b>', STYLES['small']),
         Paragraph('<b>Total Amount</b>', STYLES['small']),
         Paragraph('<b>Confirmed</b>', STYLES['small']),
         Paragraph('<b>Pending</b>', STYLES['small']),
         Paragraph('<b>Cancelled</b>', STYLES['small'])],
        [str(total_orders), format_number(total_amount), str(confirmed), str(pending), str(cancelled)]
    ]
    elements.append(build_table(summary, [95, 100, 80, 80, 80]))
    elements.append(Spacer(1, 20))
    
    elements.append(Paragraph('Order Details', STYLES['section']))
    table_data = [['Order #', 'Customer', 'Date', 'Status', 'Amount']]
    
    STATUS_MAP = {'pending': 'Pending', 'confirmed': 'Confirmed', 'processing': 'Processing', 
                  'shipped': 'Shipped', 'delivered': 'Delivered', 'cancelled': 'Cancelled'}
    
    for o in orders:
        table_data.append([
            o.get('order_number', ''),
            o.get('customer_name', ''),
            format_date(o.get('order_date', '')),
            STATUS_MAP.get(o.get('status', ''), o.get('status', '')),
            format_number(o.get('total_amount', 0)),
        ])
    
    if total_orders > 0:
        table_data.append(['', 'Total', '', '', format_number(total_amount)])
    
    elements.append(build_table(table_data, [90, 120, 80, 70, 95]))
    
    doc.build(elements, lambda c, d: add_page_header_footer(c, d, title))
    buffer.seek(0)
    return buffer


def generate_purchases_report(orders, filters=None):
    """Generate purchase orders report PDF."""
    buffer = BytesIO()
    title = 'Purchases Report'
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=2.5*cm, bottomMargin=2*cm,
                            leftMargin=2*cm, rightMargin=2*cm)
    
    elements = []
    elements.append(Paragraph(title, STYLES['title']))
    elements.append(Paragraph('Comprehensive purchase orders report', STYLES['subtitle']))
    
    total_orders = len(orders)
    total_amount = sum(float(o.get('total_amount', 0) or 0) for o in orders)
    
    summary = [
        [Paragraph('<b>Total Purchase Orders</b>', STYLES['small']),
         Paragraph('<b>Total Amount</b>', STYLES['small'])],
        [str(total_orders), format_number(total_amount)]
    ]
    elements.append(build_table(summary, [200, 200]))
    elements.append(Spacer(1, 20))
    
    elements.append(Paragraph('Purchase Order Details', STYLES['section']))
    table_data = [['Order #', 'Supplier', 'Date', 'Status', 'Amount']]
    
    STATUS_MAP = {'pending': 'Pending', 'confirmed': 'Confirmed', 'received': 'Received', 'cancelled': 'Cancelled'}
    
    for o in orders:
        table_data.append([
            o.get('order_number', ''),
            o.get('supplier_name', ''),
            format_date(o.get('order_date', '')),
            STATUS_MAP.get(o.get('status', ''), o.get('status', '')),
            format_number(o.get('total_amount', 0)),
        ])
    
    if total_orders > 0:
        table_data.append(['', 'Total', '', '', format_number(total_amount)])
    
    elements.append(build_table(table_data, [90, 120, 80, 70, 95]))
    
    doc.build(elements, lambda c, d: add_page_header_footer(c, d, title))
    buffer.seek(0)
    return buffer


def generate_employees_report(employees, filters=None):
    """Generate HR employees report PDF."""
    buffer = BytesIO()
    title = 'Human Resources Report'
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=2.5*cm, bottomMargin=2*cm,
                            leftMargin=2*cm, rightMargin=2*cm)
    
    elements = []
    elements.append(Paragraph(title, STYLES['title']))
    elements.append(Paragraph('Comprehensive employee report', STYLES['subtitle']))
    
    total = len(employees)
    active = sum(1 for e in employees if e.get('is_active', True))
    total_salary = sum(float(e.get('salary', 0) or 0) for e in employees)
    
    summary = [
        [Paragraph('<b>Total Employees</b>', STYLES['small']),
         Paragraph('<b>Active Employees</b>', STYLES['small']),
         Paragraph('<b>Total Salaries</b>', STYLES['small'])],
        [str(total), str(active), format_number(total_salary)]
    ]
    elements.append(build_table(summary, [135, 135, 135]))
    elements.append(Spacer(1, 20))
    
    elements.append(Paragraph('Employee Details', STYLES['section']))
    table_data = [['ID', 'Name', 'Department', 'Position', 'Salary', 'Status']]
    
    for e in employees:
        table_data.append([
            e.get('employee_number', ''),
            f"{e.get('first_name', '')} {e.get('last_name', '')}",
            e.get('department_name', ''),
            e.get('position', ''),
            format_number(e.get('salary', 0)),
            'Active' if e.get('is_active', True) else 'Inactive',
        ])
    
    elements.append(build_table(table_data, [50, 90, 80, 80, 70, 60]))
    
    doc.build(elements, lambda c, d: add_page_header_footer(c, d, title))
    buffer.seek(0)
    return buffer


def generate_projects_report(projects, filters=None):
    """Generate projects report PDF."""
    buffer = BytesIO()
    title = 'Projects Report'
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=2.5*cm, bottomMargin=2*cm,
                            leftMargin=2*cm, rightMargin=2*cm)
    
    elements = []
    elements.append(Paragraph(title, STYLES['title']))
    elements.append(Paragraph('Comprehensive projects report', STYLES['subtitle']))
    
    total = len(projects)
    total_budget = sum(float(p.get('budget', 0) or 0) for p in projects)
    total_spent = sum(float(p.get('spent', 0) or 0) for p in projects)
    active = sum(1 for p in projects if p.get('status') in ('active', 'in_progress'))
    
    summary = [
        [Paragraph('<b>Total Projects</b>', STYLES['small']),
         Paragraph('<b>Budget</b>', STYLES['small']),
         Paragraph('<b>Spent</b>', STYLES['small']),
         Paragraph('<b>Active</b>', STYLES['small'])],
        [str(total), format_number(total_budget), format_number(total_spent), str(active)]
    ]
    elements.append(build_table(summary, [100, 100, 100, 100]))
    elements.append(Spacer(1, 20))
    
    elements.append(Paragraph('Project Details', STYLES['section']))
    table_data = [['Project', 'Client', 'Status', 'Budget', 'Spent', 'Remaining']]
    
    STATUS_MAP = {'planning': 'Planning', 'active': 'Active', 'in_progress': 'In Progress',
                  'on_hold': 'On Hold', 'completed': 'Completed', 'cancelled': 'Cancelled'}
    
    for p in projects:
        budget = float(p.get('budget', 0) or 0)
        spent = float(p.get('spent', 0) or 0)
        table_data.append([
            p.get('name', ''),
            p.get('customer_name', ''),
            STATUS_MAP.get(p.get('status', ''), p.get('status', '')),
            format_number(budget),
            format_number(spent),
            format_number(budget - spent),
        ])
    
    elements.append(build_table(table_data, [100, 80, 60, 70, 70, 70]))
    
    doc.build(elements, lambda c, d: add_page_header_footer(c, d, title))
    buffer.seek(0)
    return buffer


def generate_cash_flow_statement(date_from=None, date_to=None):
    """Generate cash flow statement PDF."""
    buffer = BytesIO()
    title = 'Cash Flow Statement'
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=2.5*cm, bottomMargin=2*cm,
                            leftMargin=2*cm, rightMargin=2*cm)
    
    from accounting.models import Account, JournalEntry, Transaction, AccountType
    from django.db.models import Sum, DecimalField, Value
    from django.db.models.functions import Coalesce
    
    elements = []
    elements.append(Paragraph(title, STYLES['title']))
    
    period_text = 'Operating Period'
    if date_from and date_to:
        period_text = f'From {date_from} to {date_to}'
    elif date_from:
        period_text = f'From {date_from}'
    elif date_to:
        period_text = f'To {date_to}'
    elements.append(Paragraph(period_text, STYLES['subtitle']))
    
    # Get posted entries in date range
    entries = JournalEntry.objects.filter(is_posted=True)
    if date_from:
        entries = entries.filter(entry_date__gte=date_from)
    if date_to:
        entries = entries.filter(entry_date__lte=date_to)
    
    # Operating Activities
    operating_in = 0
    operating_out = 0
    for account in Account.objects.filter(account_type=AccountType.INCOME, is_active=True):
        total = account.transactions.filter(journal_entry__in=entries, transaction_type='credit').aggregate(
            t=Coalesce(Sum('amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']
        total -= account.transactions.filter(journal_entry__in=entries, transaction_type='debit').aggregate(
            t=Coalesce(Sum('amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']
        if total > 0:
            operating_in += total
    
    for account in Account.objects.filter(account_type=AccountType.EXPENSE, is_active=True):
        total = account.transactions.filter(journal_entry__in=entries, transaction_type='debit').aggregate(
            t=Coalesce(Sum('amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']
        total -= account.transactions.filter(journal_entry__in=entries, transaction_type='credit').aggregate(
            t=Coalesce(Sum('amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']
        if total > 0:
            operating_out += total
    
    net_operating = operating_in - operating_out
    
    # Investing Activities (asset changes)
    investing = 0
    for account in Account.objects.filter(account_type=AccountType.ASSET, is_active=True):
        total = account.transactions.filter(journal_entry__in=entries, transaction_type='debit').aggregate(
            t=Coalesce(Sum('amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']
        total -= account.transactions.filter(journal_entry__in=entries, transaction_type='credit').aggregate(
            t=Coalesce(Sum('amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']
        investing += total
    
    # Financing Activities (liability + equity changes)
    financing = 0
    for account in Account.objects.filter(account_type__in=[AccountType.LIABILITY, AccountType.EQUITY], is_active=True):
        total = account.transactions.filter(journal_entry__in=entries, transaction_type='credit').aggregate(
            t=Coalesce(Sum('amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']
        total -= account.transactions.filter(journal_entry__in=entries, transaction_type='debit').aggregate(
            t=Coalesce(Sum('amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']
        financing += total
    
    net_cash = net_operating + investing + financing
    
    # Operating Activities Section
    elements.append(Paragraph('1. Cash Flows from Operating Activities', STYLES['section']))
    op_data = [
        ['Item', 'Amount'],
        ['Cash Inflows', format_number(operating_in)],
        ['Cash Outflows', f'({format_number(operating_out)})'],
        [Paragraph('<b>Net Operating Cash Flow</b>', STYLES['total']), 
         Paragraph(f'<b>{format_number(net_operating)}</b>', STYLES['total'])]
    ]
    elements.append(build_table(op_data, [300, 150], PRIMARY))
    elements.append(Spacer(1, 15))
    
    # Investing Activities Section
    elements.append(Paragraph('2. Cash Flows from Investing Activities', STYLES['section']))
    inv_data = [
        ['Item', 'Amount'],
        ['Net Investing Cash Flow', format_number(investing)],
    ]
    color = SECONDARY if investing >= 0 else ACCENT
    elements.append(build_table(inv_data, [300, 150], color))
    elements.append(Spacer(1, 15))
    
    # Financing Activities Section
    elements.append(Paragraph('3. Cash Flows from Financing Activities', STYLES['section']))
    fin_data = [
        ['Item', 'Amount'],
        ['Net Financing Cash Flow', format_number(financing)],
    ]
    color = SECONDARY if financing >= 0 else ACCENT
    elements.append(build_table(fin_data, [300, 150], color))
    elements.append(Spacer(1, 20))
    
    # Net Cash Flow
    elements.append(HRFlowable(width="100%", thickness=2, color=PRIMARY))
    elements.append(Spacer(1, 10))
    net_data = [
        [Paragraph('<b>Net Change in Cash</b>', STYLES['total']), 
         Paragraph(f'<b>{format_number(net_cash)}</b>', STYLES['total'])]
    ]
    net_table = Table(net_data, colWidths=[300, 150])
    net_table.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (-1, -1), FONT),
        ('FONTSIZE', (0, 0), (-1, -1), 12),
        ('BACKGROUND', (0, 0), (-1, -1), LIGHT_BLUE),
        ('GRID', (0, 0), (-1, -1), 1.5, PRIMARY),
        ('TOPPADDING', (0, 0), (-1, -1), 8),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 8),
    ]))
    elements.append(net_table)
    
    doc.build(elements, lambda c, d: add_page_header_footer(c, d, title))
    buffer.seek(0)
    return buffer


def generate_enhanced_income_statement(date_from=None, date_to=None):
    """Generate enhanced income statement PDF with comparison."""
    buffer = BytesIO()
    title = 'Detailed Income Statement'
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=2.5*cm, bottomMargin=2*cm,
                            leftMargin=2*cm, rightMargin=2*cm)
    
    from accounting.models import Account, AccountType, JournalEntry, Transaction
    from django.db.models import Sum, DecimalField, Value
    from django.db.models.functions import Coalesce
    
    elements = []
    elements.append(Paragraph(title, STYLES['title']))
    period_text = ''
    if date_from and date_to:
        period_text = f'Period: From {date_from} to {date_to}'
    elements.append(Paragraph(period_text, STYLES['subtitle']))
    elements.append(Spacer(1, 15))
    
    entries = JournalEntry.objects.filter(is_posted=True)
    if date_from: entries = entries.filter(entry_date__gte=date_from)
    if date_to: entries = entries.filter(entry_date__lte=date_to)
    
    # Revenue
    elements.append(Paragraph('Revenue', STYLES['section']))
    rev_data = [['Account Code', 'Account Name', 'Amount']]
    total_rev = 0
    for acc in Account.objects.filter(account_type=AccountType.INCOME, is_active=True):
        cr = acc.transactions.filter(journal_entry__in=entries, transaction_type='credit').aggregate(
            t=Coalesce(Sum('amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']
        dr = acc.transactions.filter(journal_entry__in=entries, transaction_type='debit').aggregate(
            t=Coalesce(Sum('amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']
        bal = cr - dr
        if bal != 0:
            rev_data.append([acc.code, acc.name, format_number(bal)])
            total_rev += bal
    rev_data.append([Paragraph('<b>Total Revenue</b>', STYLES['total']), '', 
                     Paragraph(f'<b>{format_number(total_rev)}</b>', STYLES['total'])])
    elements.append(build_table(rev_data, [80, 220, 120], SECONDARY))
    elements.append(Spacer(1, 15))
    
    # Expenses
    elements.append(Paragraph('Expenses', STYLES['section']))
    exp_data = [['Account Code', 'Account Name', 'Amount']]
    total_exp = 0
    for acc in Account.objects.filter(account_type=AccountType.EXPENSE, is_active=True):
        dr = acc.transactions.filter(journal_entry__in=entries, transaction_type='debit').aggregate(
            t=Coalesce(Sum('amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']
        cr = acc.transactions.filter(journal_entry__in=entries, transaction_type='credit').aggregate(
            t=Coalesce(Sum('amount'), Value(0), output_field=DecimalField(max_digits=16, decimal_places=2))
        )['t']
        bal = dr - cr
        if bal != 0:
            exp_data.append([acc.code, acc.name, format_number(bal)])
            total_exp += bal
    exp_data.append([Paragraph('<b>Total Expenses</b>', STYLES['total']), '', 
                     Paragraph(f'<b>{format_number(total_exp)}</b>', STYLES['total'])])
    elements.append(build_table(exp_data, [80, 220, 120], ACCENT))
    elements.append(Spacer(1, 20))
    
    # Net Profit
    net = total_rev - total_exp
    net_color = SECONDARY if net >= 0 else ACCENT
    net_data = [[Paragraph('<b>Net Profit / Loss</b>', STYLES['total']), 
                 Paragraph(f'<b>{format_number(net)}</b>', STYLES['total'])]]
    net_table = Table(net_data, colWidths=[300, 150])
    net_table.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (-1, -1), FONT),
        ('FONTSIZE', (0, 0), (-1, -1), 14),
        ('BACKGROUND', (0, 0), (-1, -1), LIGHT_BLUE if net >= 0 else LIGHT_RED),
        ('GRID', (0, 0), (-1, -1), 1.5, net_color),
        ('TOPPADDING', (0, 0), (-1, -1), 10),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 10),
    ]))
    elements.append(net_table)
    
    doc.build(elements, lambda c, d: add_page_header_footer(c, d, title))
    buffer.seek(0)
    return buffer


def generate_enhanced_balance_sheet(date_to=None):
    """Generate enhanced balance sheet PDF."""
    buffer = BytesIO()
    title = 'Detailed Balance Sheet'
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=2.5*cm, bottomMargin=2*cm,
                            leftMargin=2*cm, rightMargin=2*cm)
    
    from accounting.models import Account, AccountType
    
    elements = []
    elements.append(Paragraph(title, STYLES['title']))
    if date_to:
        elements.append(Paragraph(f'As of: {date_to}', STYLES['subtitle']))
    else:
        elements.append(Paragraph(f'As of: {datetime.now().strftime("%Y-%m-%d")}', STYLES['subtitle']))
    elements.append(Spacer(1, 15))
    
    # Assets
    elements.append(Paragraph('Assets', STYLES['section']))
    asset_data = [['Account Code', 'Account Name', 'Amount']]
    total_assets = 0
    for acc in Account.objects.filter(account_type=AccountType.ASSET, is_active=True):
        if acc.current_balance != 0:
            asset_data.append([acc.code, acc.name, format_number(acc.current_balance)])
            total_assets += acc.current_balance
    asset_data.append([Paragraph('<b>Total Assets</b>', STYLES['total']), '', 
                      Paragraph(f'<b>{format_number(total_assets)}</b>', STYLES['total'])])
    elements.append(build_table(asset_data, [80, 220, 120], PRIMARY))
    elements.append(Spacer(1, 15))
    
    # Liabilities
    elements.append(Paragraph('Liabilities', STYLES['section']))
    liab_data = [['Account Code', 'Account Name', 'Amount']]
    total_liab = 0
    for acc in Account.objects.filter(account_type=AccountType.LIABILITY, is_active=True):
        if acc.current_balance != 0:
            liab_data.append([acc.code, acc.name, format_number(acc.current_balance)])
            total_liab += acc.current_balance
    liab_data.append([Paragraph('<b>Total Liabilities</b>', STYLES['total']), '', 
                     Paragraph(f'<b>{format_number(total_liab)}</b>', STYLES['total'])])
    elements.append(build_table(liab_data, [80, 220, 120], colors.Color(0.6, 0.3, 0.3)))
    elements.append(Spacer(1, 15))
    
    # Equity
    elements.append(Paragraph('Equity', STYLES['section']))
    eq_data = [['Account Code', 'Account Name', 'Amount']]
    total_eq = 0
    for acc in Account.objects.filter(account_type=AccountType.EQUITY, is_active=True):
        if acc.current_balance != 0:
            eq_data.append([acc.code, acc.name, format_number(acc.current_balance)])
            total_eq += acc.current_balance
    eq_data.append([Paragraph('<b>Total Equity</b>', STYLES['total']), '', 
                   Paragraph(f'<b>{format_number(total_eq)}</b>', STYLES['total'])])
    elements.append(build_table(eq_data, [80, 220, 120], colors.Color(0.3, 0.5, 0.3)))
    elements.append(Spacer(1, 20))
    
    # Total check
    total_le = total_liab + total_eq
    check_data = [
        [Paragraph('<b>Total Liabilities + Equity</b>', STYLES['total']),
         Paragraph(f'<b>{format_number(total_le)}</b>', STYLES['total'])],
        [Paragraph('<b>Total Assets</b>', STYLES['total']),
         Paragraph(f'<b>{format_number(total_assets)}</b>', STYLES['total'])],
        [Paragraph('<b>Difference</b>', STYLES['total']),
         Paragraph(f'<b>{format_number(total_assets - total_le)}</b>', STYLES['total'])],
    ]
    check_table = Table(check_data, colWidths=[300, 150])
    check_table.setStyle(TableStyle([
        ('FONTNAME', (0, 0), (-1, -1), FONT),
        ('FONTSIZE', (0, 0), (-1, -1), 11),
        ('BACKGROUND', (0, 0), (-1, -1), LIGHT_BLUE),
        ('GRID', (0, 0), (-1, -1), 1, PRIMARY),
        ('TOPPADDING', (0, 0), (-1, -1), 6),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
    ]))
    elements.append(check_table)
    
    doc.build(elements, lambda c, d: add_page_header_footer(c, d, title))
    buffer.seek(0)
    return buffer