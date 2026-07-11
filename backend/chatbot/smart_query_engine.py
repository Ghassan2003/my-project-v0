"""
Smart Query Engine for RIADAH ERP chatbot (v2).
Translates natural language queries into SQL queries and returns formatted results.
Updated to match the current 23-app structure after removing contracts, assets,
insurance, budget, and internalaudit modules.
"""

import logging
from datetime import datetime, timedelta

from django.db import connection

from .translations import QUERY_ENGINE_UNSUPPORTED, QUERY_ENGINE_SQL_ERROR

logger = logging.getLogger(__name__)


class SmartQueryEngine:
    """
    Natural Language to SQL engine for ERP data queries.

    Maps classified intents to pre-defined SQL queries that fetch
    data from the relevant ERP modules. Results are formatted in Arabic.

    Supported domains:
        - Sales: فواتير البيع، المنتجات الأكثر مبيعاً، ملخص المبيعات
        - HR: الموظفين، الحضور، الإجازات
        - Financial: الأرباح، المصروفات، الإيرادات، الميزانية العمومية
        - Purchases: المشتريات، الموردين، أوامر الشراء
        - CRM: العملاء، الفرص، خط أنبوب المبيعات
        - Projects: المشاريع، المخاطر، التقدم
        - POS: نقاط البيع، المبيعات المباشرة
        - Payroll: الرواتب، كشف المرتبات
    """

    def process_query(self, user, query_text, intent, company_context=None):
        """Process a natural language query and return a formatted Arabic response."""
        try:
            if intent == 'sales_query':
                return self._handle_sales_query(query_text, company_context)
            elif intent == 'hr_query':
                return self._handle_hr_query(query_text, company_context)
            elif intent == 'financial_query':
                return self._handle_financial_query(query_text, company_context)
            elif intent == 'purchases_query':
                return self._handle_purchases_query(query_text, company_context)
            elif intent == 'crm_query':
                return self._handle_crm_query(query_text, company_context)
            elif intent == 'projects_query':
                return self._handle_projects_query(query_text, company_context)
            elif intent == 'pos_query':
                return self._handle_pos_query(query_text, company_context)
            elif intent == 'payroll_query':
                return self._handle_payroll_query(query_text, company_context)
            else:
                return QUERY_ENGINE_UNSUPPORTED

        except Exception as exc:
            logger.error(
                'SmartQueryEngine error for user %s, intent %s: %s',
                user.username if user else 'anonymous',
                intent,
                str(exc),
                exc_info=True,
            )
            return QUERY_ENGINE_SQL_ERROR

    # ── Company Filtering Infrastructure ────────────────────────────────────
    # When multi-company support is implemented, each _query_* method should
    # call self._company_where_clause() and append the result to its SQL.
    # Example:
    #     WHERE DATE(created_at) = CURRENT_DATE {self._company_where_clause(company_context)}
    #
    # The company_context dict is expected to contain:
    #     {'company_id': int, 'company_name': str}
    #
    # Tables that will need company_id filtering (when the column exists):
    #     sales_salesorder, purchases_purchaseorder, hr_employee,
    #     pos_possale, payroll_payrollrecord, crm_lead, projects_project

    @staticmethod
    def _company_where_clause(company_context, has_where=False):
        """
        Return a SQL WHERE/AND fragment for company filtering.

        Args:
            company_context: Dict with optional 'company_id' key.
            has_where: If True, the query already has a WHERE clause so
                return 'AND company_id = <id>'. If False, return
                'WHERE company_id = <id>' (for queries without WHERE).

        Returns:
            str: 'AND/WHERE company_id = <id>' if company_context has company_id,
                 otherwise an empty string.

        Usage in queries:
            WHERE some_condition {self._company_where_clause(ctx, has_where=True)}
            FROM table {self._company_where_clause(ctx, has_where=False)}
        """
        company_id = company_context.get('company_id') if company_context else None
        if company_id:
            prefix = 'AND' if has_where else 'WHERE'
            return f'{prefix} company_id = {int(company_id)}'
        return ''

    # ── Sales Queries ──────────────────────────────────────────────────

    def _handle_sales_query(self, query_text, company_context=None):
        """Handle sales-related queries."""
        query_text_lower = query_text.lower()

        if any(kw in query_text_lower for kw in ['اليوم', 'يوم']):
            return self._query_sales_today(company_context)
        elif any(kw in query_text_lower for kw in ['الشهر', 'شهري']):
            return self._query_sales_this_month(company_context)
        elif any(kw in query_text_lower for kw in ['أفضل', 'أكثر', 'المنتجات']):
            return self._query_top_products(company_context)
        elif any(kw in query_text_lower for kw in ['فواتير', 'عدد الفواتير']):
            return self._query_invoice_count(company_context)
        elif any(kw in query_text_lower for kw in ['عميل', 'عملاء']):
            return self._query_customers_count(company_context)
        else:
            return self._query_sales_summary(company_context)

    def _query_sales_today(self, company_context=None):
        """Get total sales for today."""
        company_clause = self._company_where_clause(company_context, has_where=True)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT COUNT(*) as count, COALESCE(SUM(total_amount), 0) as total
                FROM sales_salesorder
                WHERE DATE(created_at) = CURRENT_DATE {company_clause}
            """)
            row = cursor.fetchone()
            count, total = (row[0], float(row[1])) if row else (0, 0)

        return (
            f'📊 **ملخص مبيعات اليوم:**\n'
            f'• عدد أوامر البيع: {count}\n'
            f'• إجمالي المبيعات: {total:,.2f} ريال'
        )

    def _query_sales_this_month(self, company_context=None):
        """Get total sales for the current month."""
        company_clause = self._company_where_clause(company_context, has_where=True)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT COUNT(*) as count, COALESCE(SUM(total_amount), 0) as total
                FROM sales_salesorder
                WHERE TO_CHAR(created_at, 'YYYY-MM') = TO_CHAR(CURRENT_DATE, 'YYYY-MM') {company_clause}
            """)
            row = cursor.fetchone()
            count, total = (row[0], float(row[1])) if row else (0, 0)

        return (
            f'📊 **ملخص مبيعات الشهر الحالي:**\n'
            f'• عدد أوامر البيع: {count}\n'
            f'• إجمالي المبيعات: {total:,.2f} ريال'
        )

    def _query_top_products(self, company_context=None):
        """Get the top 5 best-selling products."""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT product_name, COALESCE(SUM(quantity), 0) as qty
                FROM sales_salesorderitem
                GROUP BY product_name
                ORDER BY qty DESC
                LIMIT 5
            """)
            rows = cursor.fetchall()

        if not rows or (len(rows) == 1 and rows[0][1] == 0):
            return 'لا تتوفر بيانات كافية عن المنتجات الأكثر مبيعاً حالياً.'

        lines = ['🏆 **أفضل 5 منتجات مبيعاً:**']
        for i, (name, qty) in enumerate(rows, 1):
            lines.append(f'{i}. {name} — {int(qty)} وحدة')

        return '\n'.join(lines)

    def _query_invoice_count(self, company_context=None):
        """Get total number of invoices."""
        company_clause = self._company_where_clause(company_context, has_where=False)
        with connection.cursor() as cursor:
            cursor.execute(f"SELECT COUNT(*) FROM sales_salesorder {company_clause}")
            row = cursor.fetchone()
            count = row[0] if row else 0

        return f'📄 إجمالي عدد أوامر البيع في النظام: **{count}** أمر.'

    def _query_customers_count(self, company_context=None):
        """Get total number of customers."""
        with connection.cursor() as cursor:
            cursor.execute("SELECT COUNT(*) FROM sales_customer")
            row = cursor.fetchone()
            count = row[0] if row else 0

        return f'👥 إجمالي عدد العملاء في النظام: **{count}** عميل.'

    def _query_sales_summary(self, company_context=None):
        """Get general sales summary."""
        company_clause = self._company_where_clause(company_context, has_where=False)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT
                    COUNT(*) as total_invoices,
                    COALESCE(SUM(total_amount), 0) as total_amount,
                    COALESCE(AVG(total_amount), 0) as avg_amount
                FROM sales_salesorder
                {company_clause}
            """)
            row = cursor.fetchone()
            if row:
                total, amount, avg = row[0], float(row[1]), float(row[2])
            else:
                total, amount, avg = 0, 0, 0

        return (
            f'📊 **ملخص المبيعات العام:**\n'
            f'• إجمالي الأوامر: {total}\n'
            f'• إجمالي المبيعات: {amount:,.2f} ريال\n'
            f'• متوسط قيمة الأمر: {avg:,.2f} ريال'
        )

    # ── HR Queries ─────────────────────────────────────────────────────

    def _handle_hr_query(self, query_text, company_context=None):
        """Handle HR-related queries."""
        query_text_lower = query_text.lower()

        if any(kw in query_text_lower for kw in ['عدد', 'كم موظف', 'موظفين']):
            return self._query_employee_count(company_context)
        elif any(kw in query_text_lower for kw in ['إجازة', 'إجازات']):
            return self._query_leave_summary(company_context)
        elif any(kw in query_text_lower for kw in ['حضور', 'تأخير', 'حاضر', 'غياب', 'غيابات']):
            return self._query_attendance_summary(company_context)
        elif any(kw in query_text_lower for kw in ['قسم', 'أقسام', 'هيكل']):
            return self._query_departments_summary(company_context)
        else:
            return self._query_hr_summary(company_context)

    def _query_employee_count(self, company_context=None):
        """Get total number of employees."""
        company_clause = self._company_where_clause(company_context, has_where=True)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT COUNT(*) FROM hr_employee
                WHERE is_active = true {company_clause}
            """)
            row = cursor.fetchone()
            count = row[0] if row else 0

        return f'👥 إجمالي عدد الموظفين النشطين في النظام: **{count}** موظف.'

    def _query_leave_summary(self, company_context=None):
        """Get leave/absence summary."""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT
                    COUNT(CASE WHEN approval_status = 'pending' THEN 1 END) as pending,
                    COUNT(CASE WHEN approval_status = 'approved' THEN 1 END) as approved,
                    COUNT(CASE WHEN approval_status = 'rejected' THEN 1 END) as rejected
                FROM hr_leaverequest
            """)
            row = cursor.fetchone()
            if row:
                pending, approved, rejected = row
            else:
                pending = approved = rejected = 0

        return (
            f'📋 **ملخص الإجازات:**\n'
            f'• قيد الانتظار: {pending}\n'
            f'• موافق عليها: {approved}\n'
            f'• مرفوضة: {rejected}'
        )

    def _query_attendance_summary(self, company_context=None):
        """Get attendance summary."""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT
                    COUNT(CASE WHEN status = 'present' THEN 1 END) as present,
                    COUNT(CASE WHEN status = 'absent' THEN 1 END) as absent,
                    COUNT(CASE WHEN status = 'late' THEN 1 END) as late
                FROM hr_attendance
                WHERE DATE(date) = CURRENT_DATE
            """)
            row = cursor.fetchone()
            if row:
                present, absent, late = row
            else:
                present = absent = late = 0

        today = datetime.now().strftime('%Y-%m-%d')
        return (
            f'📋 **ملخص الحضور لليوم ({today}):**\n'
            f'• حاضر: {present}\n'
            f'• غائب: {absent}\n'
            f'• متأخر: {late}'
        )

    def _query_departments_summary(self, company_context=None):
        """Get departments summary."""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT d.name, COUNT(e.id) as emp_count
                FROM hr_department d
                LEFT JOIN hr_employee e ON e.department_id = d.id AND e.is_active = true
                GROUP BY d.name
                ORDER BY emp_count DESC
                LIMIT 10
            """)
            rows = cursor.fetchall()

        if not rows:
            return 'لا تتوفر بيانات عن الأقسام حالياً.'

        lines = ['🏢 **الأقسام وعدد الموظفين:**']
        for name, count in rows:
            lines.append(f'• {name}: {count} موظف')

        return '\n'.join(lines)

    def _query_hr_summary(self, company_context=None):
        """Get general HR summary."""
        company_clause = self._company_where_clause(company_context, has_where=True)
        with connection.cursor() as cursor:
            cursor.execute(f"SELECT COUNT(*) FROM hr_employee WHERE is_active = true {company_clause}")
            row = cursor.fetchone()
            total = row[0] if row else 0

        return (
            f'👥 **ملخص الموارد البشرية:**\n'
            f'• إجمالي الموظفين النشطين: {total}\n'
            f'• يمكنك الاطلاع على التفاصيل من: الأقسام، الحضور، الإجازات، الرواتب، تقييم الأداء، التوظيف، التدريب.'
        )

    # ── Financial Queries ──────────────────────────────────────────────

    def _handle_financial_query(self, query_text, company_context=None):
        """Handle financial-related queries."""
        query_text_lower = query_text.lower()

        if any(kw in query_text_lower for kw in ['ربح', 'أرباح', 'صافي']):
            return self._query_profit_summary(company_context)
        elif any(kw in query_text_lower for kw in ['مصروف', 'مصاريف', 'مصروفات', 'تكلفة', 'تكاليف']):
            return self._query_expenses_summary(company_context)
        elif any(kw in query_text_lower for kw in ['إيراد', 'إيرادات', 'دخل']):
            return self._query_revenue_summary(company_context)
        elif any(kw in query_text_lower for kw in ['ميزانية', 'ميزان', 'الميزانية العمومية']):
            return self._query_balance_sheet_summary(company_context)
        else:
            return self._query_financial_summary(company_context)

    def _query_profit_summary(self, company_context=None):
        """Get profit summary."""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT
                    COALESCE(SUM(CASE WHEN a.account_type = 'income' THEN t.amount ELSE 0 END), 0) as income,
                    COALESCE(SUM(CASE WHEN a.account_type = 'expense' THEN t.amount ELSE 0 END), 0) as expenses
                FROM accounting_transaction t
                JOIN accounting_account a ON t.account_id = a.id
                JOIN accounting_journalentry j ON t.journal_entry_id = j.id
                WHERE j.is_posted = true
            """)
            row = cursor.fetchone()
            if row:
                income, expenses = float(row[0]), float(row[1])
                profit = income - expenses
            else:
                income = expenses = profit = 0

        return (
            f'💰 **ملخص الأرباح:**\n'
            f'• إجمالي الإيرادات: {income:,.2f} ريال\n'
            f'• إجمالي المصروفات: {expenses:,.2f} ريال\n'
            f'• صافي الربح: {profit:,.2f} ريال'
        )

    def _query_expenses_summary(self, company_context=None):
        """Get expenses summary."""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT
                    a.name,
                    COALESCE(SUM(t.amount), 0) as total
                FROM accounting_transaction t
                JOIN accounting_account a ON t.account_id = a.id
                JOIN accounting_journalentry j ON t.journal_entry_id = j.id
                WHERE a.account_type = 'expense' AND j.is_posted = true
                GROUP BY a.name
                ORDER BY total DESC
                LIMIT 5
            """)
            rows = cursor.fetchall()

        if not rows:
            return 'لا تتوفر بيانات مصروفات حالياً.'

        lines = ['💸 **أعلى 5 فئات مصروفات:**']
        for name, total in rows:
            lines.append(f'• {name}: {float(total):,.2f} ريال')

        return '\n'.join(lines)

    def _query_revenue_summary(self, company_context=None):
        """Get revenue summary."""
        company_clause = self._company_where_clause(company_context, has_where=True)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT COALESCE(SUM(total_amount), 0)
                FROM sales_salesorder
                WHERE TO_CHAR(created_at, 'YYYY-MM') = TO_CHAR(CURRENT_DATE, 'YYYY-MM') {company_clause}
            """)
            row = cursor.fetchone()
            revenue = float(row[0]) if row else 0

        return (
            f'📈 **ملخص الإيرادات (الشهر الحالي):**\n'
            f'• إجمالي الإيرادات من المبيعات: {revenue:,.2f} ريال\n'
            f'لمزيد من التفاصيل، راجع وحدة المحاسبة في النظام.'
        )

    def _query_balance_sheet_summary(self, company_context=None):
        """Get balance sheet summary."""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT
                    a.account_type,
                    COALESCE(SUM(t.amount), 0) as total
                FROM accounting_transaction t
                JOIN accounting_account a ON t.account_id = a.id
                JOIN accounting_journalentry j ON t.journal_entry_id = j.id
                WHERE j.is_posted = true
                GROUP BY a.account_type
                ORDER BY a.account_type
            """)
            rows = cursor.fetchall()

        if not rows:
            return 'لا تتوفر بيانات مالية حالياً.'

        type_labels = {
            'asset': 'الأصول',
            'liability': 'الخصوم',
            'equity': 'حقوق الملكية',
            'income': 'الإيرادات',
            'expense': 'المصروفات',
        }

        lines = ['📊 **ملخص الميزانية العمومية:**']
        for atype, total in rows:
            label = type_labels.get(atype, atype)
            lines.append(f'• {label}: {float(total):,.2f} ريال')

        return '\n'.join(lines)

    def _query_financial_summary(self, company_context=None):
        """Get general financial summary."""
        company_clause = self._company_where_clause(company_context, has_where=False)
        with connection.cursor() as cursor:
            cursor.execute(f"SELECT COALESCE(SUM(total_amount), 0) FROM sales_salesorder {company_clause}")
            row = cursor.fetchone()
            total_sales = float(row[0]) if row else 0

        return (
            f'💰 **ملخص مالي عام:**\n'
            f'• إجمالي المبيعات التراكمية: {total_sales:,.2f} ريال\n'
            f'للحصول على تقارير مالية مفصّلة، راجع وحدة المحاسبة.\n'
            f'التقارير المتاحة: قائمة الدخل، الميزانية العمومية، التدفق النقدي، الفوترة، المدفوعات.'
        )

    # ── Purchases Queries ──────────────────────────────────────────────

    def _handle_purchases_query(self, query_text, company_context=None):
        """Handle purchases-related queries."""
        query_text_lower = query_text.lower()

        if any(kw in query_text_lower for kw in ['مورد', 'موردين', 'الموردين']):
            return self._query_suppliers_summary(company_context)
        elif any(kw in query_text_lower for kw in ['معلقة', 'معلق', 'قيد الانتظار']):
            return self._query_pending_purchase_orders(company_context)
        elif any(kw in query_text_lower for kw in ['مستلمة', 'مستلم', 'تم الاستلام']):
            return self._query_received_purchase_orders(company_context)
        else:
            return self._query_purchases_summary(company_context)

    def _query_purchases_summary(self, company_context=None):
        """Get general purchases summary."""
        company_clause = self._company_where_clause(company_context, has_where=False)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT
                    COUNT(*) as total_orders,
                    COALESCE(SUM(total_amount), 0) as total_amount
                FROM purchases_purchaseorder
                {company_clause}
            """)
            row = cursor.fetchone()
            if row:
                total, amount = row[0], float(row[1])
            else:
                total, amount = 0, 0

        return (
            f'🛒 **ملخص المشتريات:**\n'
            f'• إجمالي أوامر الشراء: {total}\n'
            f'• إجمالي قيمة المشتريات: {amount:,.2f} ريال\n'
            f'• راجع وحدة المشتريات والاستيراد والتصدير لمزيد من التفاصيل.'
        )

    def _query_suppliers_summary(self, company_context=None):
        """Get suppliers summary."""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT COUNT(*) FROM purchases_supplier WHERE is_active = true
            """)
            row = cursor.fetchone()
            count = row[0] if row else 0

        return (
            f'🏭 **ملخص الموردين:**\n'
            f'• إجمالي الموردين النشطين: **{count}** مورد\n'
            f'• يمكنك الاطلاع على التقييمات في وحدة التحليلات الذكية.'
        )

    def _query_pending_purchase_orders(self, company_context=None):
        """Get pending (draft) purchase orders."""
        company_clause = self._company_where_clause(company_context, has_where=True)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT COUNT(*), COALESCE(SUM(total_amount), 0)
                FROM purchases_purchaseorder
                WHERE status = 'draft' {company_clause}
            """)
            row = cursor.fetchone()
            count, amount = (row[0], float(row[1])) if row else (0, 0)

        return (
            f'⏳ **أوامر الشراء المعلقة:**\n'
            f'• عدد الأوامر: {count}\n'
            f'• إجمالي القيمة: {amount:,.2f} ريال'
        )

    def _query_received_purchase_orders(self, company_context=None):
        """Get received purchase orders."""
        company_clause = self._company_where_clause(company_context, has_where=True)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT COUNT(*), COALESCE(SUM(total_amount), 0)
                FROM purchases_purchaseorder
                WHERE status IN ('received', 'partial') {company_clause}
            """)
            row = cursor.fetchone()
            count, amount = (row[0], float(row[1])) if row else (0, 0)

        return (
            f'✅ **أوامر الشراء المستلمة:**\n'
            f'• عدد الأوامر: {count}\n'
            f'• إجمالي القيمة: {amount:,.2f} ريال'
        )

    # ── CRM Queries ───────────────────────────────────────────────────

    def _handle_crm_query(self, query_text, company_context=None):
        """Handle CRM-related queries."""
        query_text_lower = query_text.lower()

        if any(kw in query_text_lower for kw in ['فرص', 'فرصة', 'خط أنبوب']):
            return self._query_crm_pipeline(company_context)
        elif any(kw in query_text_lower for kw in ['تذك', 'دعم', 'شكوى', 'مشكلة']):
            return self._query_crm_tickets(company_context)
        elif any(kw in query_text_lower for kw in ['عميل', 'عملاء', 'محتمل', 'segment']):
            return self._query_crm_leads(company_context)
        else:
            return self._query_crm_summary(company_context)

    def _query_crm_pipeline(self, company_context=None):
        """Get CRM sales pipeline summary."""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT
                    COALESCE(pipeline_stage, 'غير محدد') as stage,
                    COUNT(*) as count,
                    COALESCE(SUM(value), 0) as total_value
                FROM crm_lead
                GROUP BY pipeline_stage
                ORDER BY total_value DESC
            """)
            rows = cursor.fetchall()

        if not rows:
            return 'لا تتوفر بيانات عن خط أنبوب المبيعات حالياً.'

        stage_labels = {
            'lead': 'عميل محتمل',
            'qualified': 'مؤهل',
            'proposal': 'عرض سعر',
            'negotiation': 'تفاوض',
            'closed_won': 'مكتسب',
            'closed_lost': 'مفقود',
        }

        lines = ['🎯 **خط أنبوب المبيعات:**']
        total_value = 0
        for stage, count, value in rows:
            label = stage_labels.get(stage, stage)
            total_value += float(value)
            lines.append(f'• {label}: {count} فرصة — {float(value):,.2f} ريال')

        lines.append(f'\n💰 **إجمالي قيمة الفرص: {total_value:,.2f} ريال**')
        return '\n'.join(lines)

    def _query_crm_tickets(self, company_context=None):
        """Get CRM support tickets summary."""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT
                    COALESCE(status, 'new') as status,
                    COUNT(*) as count
                FROM crm_ticket
                GROUP BY status
            """)
            rows = cursor.fetchall()

        if not rows:
            return 'لا تتوفر تذاكر دعم حالياً.'

        status_labels = {
            'new': 'جديدة',
            'in_progress': 'قيد التنفيذ',
            'pending_customer': 'بانتظار العميل',
            'resolved': 'محلولة',
            'closed': 'مغلقة',
            'reopened': 'مُعاد فتحها',
        }

        lines = ['🎫 **تذاكر الدعم:**']
        for status, count in rows:
            label = status_labels.get(status, status)
            lines.append(f'• {label}: {count} تذكرة')

        return '\n'.join(lines)

    def _query_crm_leads(self, company_context=None):
        """Get CRM leads summary."""
        company_clause = self._company_where_clause(company_context, has_where=False)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT
                    COUNT(*) as total,
                    COUNT(CASE WHEN status IN ('new', 'contacted', 'qualified', 'proposal', 'negotiation') THEN 1 END) as active,
                    COALESCE(SUM(value), 0) as total_value
                FROM crm_lead
                {company_clause}
            """)
            row = cursor.fetchone()
            if row:
                total, active, value = row
            else:
                total = active = 0
                value = 0

        return (
            f'👤 **ملخص العملاء المحتملين (CRM):**\n'
            f'• إجمالي العملاء المحتملين: {total}\n'
            f'• النشطين: {active}\n'
            f'• إجمالي القيمة المقدرة: {float(value):,.2f} ريال'
        )

    def _query_crm_summary(self, company_context=None):
        """Get general CRM summary."""
        company_clause = self._company_where_clause(company_context, has_where=True)
        with connection.cursor() as cursor:
            cursor.execute(f"SELECT COUNT(*) FROM crm_lead WHERE status IN ('new', 'contacted', 'qualified', 'proposal', 'negotiation') {company_clause}")
            row = cursor.fetchone()
            leads = row[0] if row else 0

        return (
            f'🤝 **ملخص إدارة العلاقات (CRM):**\n'
            f'• العملاء المحتملين النشطين: {leads}\n'
            f'• الوحدات المتاحة: الفرص، التذاكر، عروض الأسعار، خط الأنابيب، تحليلات العملاء.'
        )

    # ── Projects Queries ───────────────────────────────────────────────

    def _handle_projects_query(self, query_text, company_context=None):
        """Handle projects-related queries."""
        query_text_lower = query_text.lower()

        if any(kw in query_text_lower for kw in ['نشط', 'نشطة', 'جاري', 'قيد التنفيذ']):
            return self._query_active_projects(company_context)
        elif any(kw in query_text_lower for kw in ['مخاطر', 'خطر']):
            return self._query_project_risks(company_context)
        elif any(kw in query_text_lower for kw in ['ميزانية', 'تكلفة', 'تكلفة المشروع']):
            return self._query_project_budgets(company_context)
        else:
            return self._query_projects_summary(company_context)

    def _query_active_projects(self, company_context=None):
        """Get active projects."""
        company_clause = self._company_where_clause(company_context, has_where=False)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT
                    COUNT(CASE WHEN status = 'active' THEN 1 END) as active,
                    COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed,
                    COUNT(CASE WHEN status = 'on_hold' THEN 1 END) as on_hold
                FROM projects_project
                {company_clause}
            """)
            row = cursor.fetchone()
            if row:
                active, completed, on_hold = row
            else:
                active = completed = on_hold = 0

        return (
            f'📋 **حالة المشاريع:**\n'
            f'• نشطة: {active}\n'
            f'• مكتملة: {completed}\n'
            f'• متوقفة: {on_hold}'
        )

    def _query_project_risks(self, company_context=None):
        """Get project risks summary."""
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT
                    COALESCE(category, 'operational') as category,
                    COUNT(*) as count,
                    COALESCE(AVG(impact), 0) as avg_impact
                FROM projects_projectrisk
                GROUP BY category
                ORDER BY count DESC
            """)
            rows = cursor.fetchall()

        if not rows:
            return 'لا تتوفر بيانات عن مخاطر المشاريع حالياً.'

        category_labels = {
            'financial': 'مالي',
            'operational': 'تشغيلي',
            'technical': 'تقني',
            'regulatory': 'تنظيمي',
            'environmental': 'بيئي',
            'schedule': 'جدول زمني',
            'resource': 'موارد',
        }
        lines = ['⚠️ **مخاطر المشاريع:**']
        for cat, count, avg_impact in rows:
            label = category_labels.get(cat, cat)
            lines.append(f'• {label}: {count} خطر (متوسط التأثير: {float(avg_impact):.1f}/5)')

        return '\n'.join(lines)

    def _query_project_budgets(self, company_context=None):
        """Get project budget overview."""
        company_clause = self._company_where_clause(company_context, has_where=False)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT
                    COUNT(*) as total,
                    COALESCE(SUM(budget), 0) as total_budget,
                    COALESCE(SUM(spent), 0) as total_spent
                FROM projects_project
                {company_clause}
            """)
            row = cursor.fetchone()
            if row:
                total, budget, spent = row[0], float(row[1]), float(row[2])
            else:
                total = 0
                budget = spent = 0

        remaining = budget - spent
        return (
            f'💵 **ملخص ميزانيات المشاريع:**\n'
            f'• عدد المشاريع: {total}\n'
            f'• إجمالي الميزانيات: {budget:,.2f} ريال\n'
            f'• إجمالي المصروف: {spent:,.2f} ريال\n'
            f'• المتبقي: {remaining:,.2f} ريال'
        )

    def _query_projects_summary(self, company_context=None):
        """Get general projects summary."""
        company_clause = self._company_where_clause(company_context, has_where=False)
        with connection.cursor() as cursor:
            cursor.execute(f"SELECT COUNT(*) FROM projects_project {company_clause}")
            row = cursor.fetchone()
            total = row[0] if row else 0

        return (
            f'📁 **ملخص المشاريع:**\n'
            f'• إجمالي المشاريع: {total}\n'
            f'• يمكنك الاطلاع على: المخاطر، الميزانيات، الوثائق، المناقصات.'
        )

    # ── POS Queries ───────────────────────────────────────────────────

    def _handle_pos_query(self, query_text, company_context=None):
        """Handle POS-related queries."""
        query_text_lower = query_text.lower()

        if any(kw in query_text_lower for kw in ['اليوم', 'يوم']):
            return self._query_pos_today(company_context)
        elif any(kw in query_text_lower for kw in ['منتج', 'أكثر طلب']):
            return self._query_pos_top_products(company_context)
        else:
            return self._query_pos_summary(company_context)

    def _query_pos_today(self, company_context=None):
        """Get POS sales for today."""
        company_clause = self._company_where_clause(company_context, has_where=True)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT
                    COUNT(*) as count,
                    COALESCE(SUM(total_amount), 0) as total
                FROM pos_possale
                WHERE DATE(created_at) = CURRENT_DATE {company_clause}
            """)
            row = cursor.fetchone()
            count, total = (row[0], float(row[1])) if row else (0, 0)

        return (
            f'🏪 **مبيعات نقاط البيع اليوم:**\n'
            f'• عدد الفواتير: {count}\n'
            f'• إجمالي المبيعات: {total:,.2f} ريال'
        )

    def _query_pos_top_products(self, company_context=None):
        """Get POS top selling products.
        """
        # POS items are stored as JSONField on POSSale, not in a separate table.
        # We use a fallback message since JSON aggregation varies by database.
        return 'لا تتوفر بيانات تفصيلية عن المنتجات الأكثر طلباً في نقاط البيع. راجع تقارير نقاط البيع في النظام.'

    def _query_pos_summary(self, company_context=None):
        """Get general POS summary."""
        company_clause = self._company_where_clause(company_context, has_where=False)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT
                    COUNT(*) as count,
                    COALESCE(SUM(total_amount), 0) as total
                FROM pos_possale
                {company_clause}
            """)
            row = cursor.fetchone()
            count, total = (row[0], float(row[1])) if row else (0, 0)

        return (
            f'🏪 **ملخص نقاط البيع:**\n'
            f'• إجمالي الفواتير: {count}\n'
            f'• إجمالي المبيعات: {total:,.2f} ريال'
        )

    # ── Payroll Queries ───────────────────────────────────────────────

    def _handle_payroll_query(self, query_text, company_context=None):
        """Handle payroll-related queries."""
        query_text_lower = query_text.lower()

        if any(kw in query_text_lower for kw in ['شهر', 'الشهر']):
            return self._query_payroll_current_month(company_context)
        else:
            return self._query_payroll_summary(company_context)

    def _query_payroll_current_month(self, company_context=None):
        """Get payroll for current month."""
        company_clause = self._company_where_clause(company_context, has_where=True)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT
                    COUNT(*) as employees,
                    COALESCE(SUM(net_salary), 0) as total_net,
                    COALESCE(SUM(total_earnings), 0) as total_gross,
                    COALESCE(SUM(total_deductions_amount), 0) as total_deductions
                FROM payroll_payrollrecord
                WHERE TO_CHAR(payment_date, 'YYYY-MM') = TO_CHAR(CURRENT_DATE, 'YYYY-MM') {company_clause}
            """)
            row = cursor.fetchone()
            if row:
                employees, net, gross, deductions = row
                employees = employees or 0
                net = float(net) if net else 0
                gross = float(gross) if gross else 0
                deductions = float(deductions) if deductions else 0
            else:
                employees = net = gross = deductions = 0

        return (
            f'💰 **كشف رواتب الشهر الحالي:**\n'
            f'• عدد الموظفين: {employees}\n'
            f'• إجمالي الرواتب الأساسية: {gross:,.2f} ريال\n'
            f'• إجمالي الاستقطاعات: {deductions:,.2f} ريال\n'
            f'• صافي الرواتب: {net:,.2f} ريال'
        )

    def _query_payroll_summary(self, company_context=None):
        """Get general payroll summary."""
        company_clause = self._company_where_clause(company_context, has_where=False)
        with connection.cursor() as cursor:
            cursor.execute(f"""
                SELECT
                    COUNT(DISTINCT employee_id) as employees,
                    COALESCE(SUM(net_salary), 0) as total_net
                FROM payroll_payrollrecord
                {company_clause}
            """)
            row = cursor.fetchone()
            if row:
                employees, net = (row[0] or 0, float(row[1]) if row[1] else 0)
            else:
                employees = net = 0

        return (
            f'💰 **ملخص الرواتب:**\n'
            f'• إجمالي الموظفين: {employees}\n'
            f'• إجمالي صافي الرواتب المدفوعة: {net:,.2f} ريال\n'
            f'• راجع وحدة الرواتب للحصول على كشوف تفصيلية.'
        )


# ── Module-level singleton instance ──────────────────────────────────────────
smart_query_engine = SmartQueryEngine()
