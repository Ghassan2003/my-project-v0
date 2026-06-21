/**
 * HREmployeeFinancesPage - صفحة الإدارة المالية للموظفين.
 * قروض، سداد القروض، سلف، وقت إضافي.
 * يدعم الوضع الداكن و i18n (RTL العربية/الإنجليزية).
 */

import { useState, useCallback, useEffect } from 'react';
import { employeeFinancesAPI, employeesAPI } from '../api';
import toast from 'react-hot-toast';
import {
  Landmark, CreditCard, Banknote, Clock, Plus, X, Search,
  Users, CheckCircle, Eye, Loader2, DollarSign, Calendar,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

/* ─── الثوابت ─── */
const TABS = [
  { key: 'loans', labelAr: 'قروض', labelEn: 'Loans', icon: Landmark },
  { key: 'loanPayments', labelAr: 'سداد القروض', labelEn: 'Loan Payments', icon: CreditCard },
  { key: 'advances', labelAr: 'سلف', labelEn: 'Salary Advances', icon: Banknote },
  { key: 'overtime', labelAr: 'وقت إضافي', labelEn: 'Overtime', icon: Clock },
];

const STATUS_COLORS = {
  pending: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  approved: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  active: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  rejected: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  paid: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  partially_paid: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
};

const STATUS_LABELS_AR = {
  pending: 'معلق', approved: 'مقبول', active: 'نشط', rejected: 'مرفوض',
  paid: 'مدفوع', completed: 'مكتمل', partially_paid: 'مدفوع جزئياً',
};
const STATUS_LABELS_EN = {
  pending: 'Pending', approved: 'Approved', active: 'Active', rejected: 'Rejected',
  paid: 'Paid', completed: 'Completed', partially_paid: 'Partially Paid',
};

const EMPTY_FORMS = {
  loans: { employee: '', amount: '', monthly_installment: '', start_date: '', status: 'pending' },
  advances: { employee: '', amount: '', reason: '', date: '', status: 'pending' },
  overtime: { employee: '', hours: '', date: '', rate: '', status: 'pending' },
};

/* ─── Spinner ─── */
const Spinner = () => (
  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
);

export default function HREmployeeFinancesPage() {
  const { t, locale } = useI18n();
  const numLocale = locale === 'ar' ? 'ar-SA' : 'en-US';

  const [activeTab, setActiveTab] = useState('loans');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState('');

  /* ─── بيانات كل علامة تبويب ─── */
  const [loans, setLoans] = useState([]);
  const [loanPayments, setLoanPayments] = useState([]);
  const [advances, setAdvances] = useState([]);
  const [overtimeRecords, setOvertimeRecords] = useState([]);

  const [form, setForm] = useState({ ...EMPTY_FORMS.loans });

  /* ─── أنماط الإدخال ─── */
  const inputCls =
    'w-full px-3 py-2.5 border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-riadah-500 focus:border-transparent outline-none transition-colors';
  const selectCls =
    'w-full px-3 py-2.5 border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-riadah-500 focus:border-transparent outline-none bg-white dark:bg-gray-700 transition-colors';
  const labelCls = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';

  // ──────────────────────── Helpers ────────────────────────

  const formatAmount = (val) => Number(val || 0).toLocaleString(numLocale, { minimumFractionDigits: 2 });

  const getStatusLabel = (status) => {
    if (locale === 'ar') return STATUS_LABELS_AR[status] || status;
    return STATUS_LABELS_EN[status] || status;
  };

  const filterBySearch = (items) => {
    if (!search) return items;
    const q = search.toLowerCase();
    return items.filter((item) =>
      Object.values(item).some((v) => v && String(v).toLowerCase().includes(q))
    );
  };

  const getCurrentData = () => {
    switch (activeTab) {
      case 'loans': return loans;
      case 'loanPayments': return loanPayments;
      case 'advances': return advances;
      case 'overtime': return overtimeRecords;
      default: return [];
    }
  };

  const updateField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  // ──────────────────────── Data Fetching ────────────────────────

  const fetchEmployees = useCallback(async () => {
    try {
      const res = await employeesAPI.list({ page_size: 200 });
      setEmployees(res.data.results || res.data || []);
    } catch { /* ignore */ }
  }, []);

  const fetchTabData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      switch (activeTab) {
        case 'loans': {
          const res = await employeeFinancesAPI.getLoans(params);
          setLoans(res.data.results || res.data || []);
          break;
        }
        case 'loanPayments': {
          const res = await employeeFinancesAPI.getLoanPayments();
          setLoanPayments(res.data.results || res.data || []);
          break;
        }
        case 'advances': {
          const res = await employeeFinancesAPI.getAdvances(params);
          setAdvances(res.data.results || res.data || []);
          break;
        }
        case 'overtime': {
          const res = await employeeFinancesAPI.getOvertime(params);
          setOvertimeRecords(res.data.results || res.data || []);
          break;
        }
      }
    } catch {
      toast.error(t('errorLoadingData') || 'خطأ في تحميل البيانات');
    } finally {
      setLoading(false);
    }
  }, [activeTab, search, t]);

  useEffect(() => { fetchEmployees(); }, [fetchEmployees]);
  useEffect(() => { fetchTabData(); }, [fetchTabData]);

  // ──────────────────────── Actions ────────────────────────

  const openCreateModal = () => {
    setForm({ ...EMPTY_FORMS[activeTab] || { employee: '' } });
    setShowCreateModal(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const data = { ...form };
      if (data.amount) data.amount = parseFloat(data.amount) || 0;
      if (data.monthly_installment) data.monthly_installment = parseFloat(data.monthly_installment) || 0;
      if (data.hours) data.hours = parseFloat(data.hours) || 0;
      if (data.rate) data.rate = parseFloat(data.rate) || 0;

      const apiMap = {
        loans: employeeFinancesAPI.createLoan,
        advances: employeeFinancesAPI.createAdvance,
        overtime: employeeFinancesAPI.createOvertime,
      };
      if (apiMap[activeTab]) {
        await apiMap[activeTab](data);
        toast.success(t('savedSuccessfully') || 'تم الحفظ بنجاح');
        setShowCreateModal(false);
        fetchTabData();
      }
    } catch {
      toast.error(t('errorSavingData') || 'خطأ في حفظ البيانات');
    } finally {
      setSaving(false);
    }
  };

  const handleApproveOvertime = async (id) => {
    setApproving(id);
    try {
      await employeeFinancesAPI.approveOvertime(id);
      toast.success(t('approved') || 'تمت الموافقة');
      fetchTabData();
    } catch {
      toast.error(t('errorSavingData') || 'خطأ في حفظ البيانات');
    } finally {
      setApproving(null);
    }
  };

  const openDetail = async (item) => {
    setDetailData(item);
    setShowDetailModal(true);
  };

  // ──────────────────────── Render Form Fields ────────────────────────

  const renderFormFields = () => {
    switch (activeTab) {
      case 'loans':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>{t('employee') || 'الموظف'} *</label>
              <select value={form.employee} onChange={(e) => updateField('employee', e.target.value)} required className={selectCls}>
                <option value="">{t('selectEmployee') || 'اختر الموظف'}</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>{t('loanAmount') || 'مبلغ القرض'} *</label>
                <input type="number" step="0.01" value={form.amount} onChange={(e) => updateField('amount', e.target.value)} required className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{t('monthlyInstallment') || 'القسط الشهري'}</label>
                <input type="number" step="0.01" value={form.monthly_installment} onChange={(e) => updateField('monthly_installment', e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className={labelCls}>{t('startDate') || 'تاريخ البداية'}</label>
              <input type="date" value={form.start_date} onChange={(e) => updateField('start_date', e.target.value)} className={inputCls} />
            </div>
          </div>
        );
      case 'advances':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>{t('employee') || 'الموظف'} *</label>
              <select value={form.employee} onChange={(e) => updateField('employee', e.target.value)} required className={selectCls}>
                <option value="">{t('selectEmployee') || 'اختر الموظف'}</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>{t('advanceAmount') || 'مبلغ السلفة'} *</label>
                <input type="number" step="0.01" value={form.amount} onChange={(e) => updateField('amount', e.target.value)} required className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{t('date') || 'التاريخ'}</label>
                <input type="date" value={form.date} onChange={(e) => updateField('date', e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className={labelCls}>{t('reason') || 'السبب'}</label>
              <textarea value={form.reason} onChange={(e) => updateField('reason', e.target.value)} rows={3}
                className={`${inputCls} resize-none`} />
            </div>
          </div>
        );
      case 'overtime':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>{t('employee') || 'الموظف'} *</label>
              <select value={form.employee} onChange={(e) => updateField('employee', e.target.value)} required className={selectCls}>
                <option value="">{t('selectEmployee') || 'اختر الموظف'}</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>{t('hours') || 'الساعات'} *</label>
                <input type="number" step="0.5" value={form.hours} onChange={(e) => updateField('hours', e.target.value)} required className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{t('date') || 'التاريخ'} *</label>
                <input type="date" value={form.date} onChange={(e) => updateField('date', e.target.value)} required className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{t('rate') || 'المعدل'}</label>
                <input type="number" step="0.01" value={form.rate} onChange={(e) => updateField('rate', e.target.value)} className={inputCls} />
              </div>
            </div>
          </div>
        );
      default: return null;
    }
  };

  // ──────────────────────── Render Tables ────────────────────────

  const renderLoansTable = (items) => (
    <>
      <thead>
        <tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
          <th className="px-4 py-3 text-right font-medium">{t('employee') || 'الموظف'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('amount') || 'المبلغ'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('monthlyInstallment') || 'القسط الشهري'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('startDate') || 'تاريخ البداية'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('status') || 'الحالة'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('actions') || 'الإجراءات'}</th>
        </tr>
      </thead>
      <tbody>
        {items.length === 0 ? (
          <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData') || 'لا توجد بيانات'}</td></tr>
        ) : items.map((item) => (
          <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
            <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.employee_name || item.employee || '-'}</td>
            <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{formatAmount(item.amount)}</td>
            <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{formatAmount(item.monthly_installment)}</td>
            <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{item.start_date || '-'}</td>
            <td className="px-4 py-3">
              <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[item.status] || ''}`}>
                {getStatusLabel(item.status)}
              </span>
            </td>
            <td className="px-4 py-3">
              <button onClick={() => openDetail(item)} className="text-riadah-500 dark:text-riadah-400 hover:text-riadah-700 p-1.5 rounded-lg hover:bg-riadah-50 dark:hover:bg-riadah-900/20 transition-colors">
                <Eye className="w-4 h-4" />
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </>
  );

  const renderLoanPaymentsTable = (items) => (
    <>
      <thead>
        <tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
          <th className="px-4 py-3 text-right font-medium">{t('employee') || 'الموظف'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('amount') || 'المبلغ'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('paymentDate') || 'تاريخ الدفع'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('status') || 'الحالة'}</th>
        </tr>
      </thead>
      <tbody>
        {items.length === 0 ? (
          <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData') || 'لا توجد بيانات'}</td></tr>
        ) : items.map((item) => (
          <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
            <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.employee_name || '-'}</td>
            <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{formatAmount(item.amount)}</td>
            <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{item.payment_date || item.date || '-'}</td>
            <td className="px-4 py-3">
              <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[item.status] || ''}`}>
                {getStatusLabel(item.status)}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </>
  );

  const renderAdvancesTable = (items) => (
    <>
      <thead>
        <tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
          <th className="px-4 py-3 text-right font-medium">{t('employee') || 'الموظف'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('amount') || 'المبلغ'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('reason') || 'السبب'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('date') || 'التاريخ'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('status') || 'الحالة'}</th>
        </tr>
      </thead>
      <tbody>
        {items.length === 0 ? (
          <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData') || 'لا توجد بيانات'}</td></tr>
        ) : items.map((item) => (
          <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
            <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.employee_name || item.employee || '-'}</td>
            <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{formatAmount(item.amount)}</td>
            <td className="px-4 py-3 text-gray-600 dark:text-gray-300 max-w-[200px] truncate">{item.reason || '-'}</td>
            <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{item.date || '-'}</td>
            <td className="px-4 py-3">
              <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[item.status] || ''}`}>
                {getStatusLabel(item.status)}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </>
  );

  const renderOvertimeTable = (items) => (
    <>
      <thead>
        <tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
          <th className="px-4 py-3 text-right font-medium">{t('employee') || 'الموظف'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('hours') || 'الساعات'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('date') || 'التاريخ'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('rate') || 'المعدل'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('status') || 'الحالة'}</th>
          <th className="px-4 py-3 text-right font-medium">{t('actions') || 'الإجراءات'}</th>
        </tr>
      </thead>
      <tbody>
        {items.length === 0 ? (
          <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData') || 'لا توجد بيانات'}</td></tr>
        ) : items.map((item) => (
          <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
            <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.employee_name || item.employee || '-'}</td>
            <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.hours || '-'}</td>
            <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{item.date || '-'}</td>
            <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{item.rate ? formatAmount(item.rate) : '-'}</td>
            <td className="px-4 py-3">
              <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[item.status] || ''}`}>
                {getStatusLabel(item.status)}
              </span>
            </td>
            <td className="px-4 py-3">
              {item.status === 'pending' && (
                <button
                  onClick={() => handleApproveOvertime(item.id)}
                  disabled={approving === item.id}
                  className="flex items-center gap-1 px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded-lg text-xs font-medium transition-colors disabled:opacity-50"
                >
                  {approving === item.id ? <Spinner /> : <CheckCircle className="w-3.5 h-3.5" />}
                  {t('approve') || 'موافقة'}
                </button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </>
  );

  const getTableContent = () => {
    const items = filterBySearch(getCurrentData());
    switch (activeTab) {
      case 'loans': return renderLoansTable(items);
      case 'loanPayments': return renderLoanPaymentsTable(items);
      case 'advances': return renderAdvancesTable(items);
      case 'overtime': return renderOvertimeTable(items);
      default: return null;
    }
  };

  const canCreate = activeTab === 'loans' || activeTab === 'advances' || activeTab === 'overtime';

  // ──────────────────────── Render ────────────────────────

  return (
    <div className="space-y-6">
      {/* ─── العنوان ─── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('employeeFinances') || 'الإدارة المالية للموظفين'}</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">{t('manageEmployeeFinances') || 'إدارة القروض والسلف والوقت الإضافي'}</p>
        </div>
        {canCreate && (
          <button onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-riadah-500 dark:bg-riadah-700 text-white rounded-lg hover:bg-riadah-600 dark:hover:bg-riadah-600 transition-colors shadow-sm font-medium">
            <Plus className="w-5 h-5" />
            {t('addNew') || 'إضافة جديد'}
          </button>
        )}
      </div>

      {/* ─── البحث ─── */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-gray-500" />
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder={t('search') || 'بحث...'}
            className="w-full pr-10 pl-4 py-2.5 border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-riadah-500 focus:border-transparent outline-none" />
        </div>
      </div>

      {/* ─── علامات التبويب ─── */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-riadah-500 dark:bg-riadah-700 text-white shadow-sm'
                  : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-600'
              }`}>
              <Icon className="w-4 h-4" />
              {locale === 'ar' ? tab.labelAr : tab.labelEn}
            </button>
          );
        })}
      </div>

      {/* ─── الجدول ─── */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-12 text-gray-400 dark:text-gray-500 gap-3">
            <Spinner /><span>{t('loading') || 'جاري التحميل...'}</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">{getTableContent()}</table>
          </div>
        )}
      </div>

      {/* ─── مودال الإضافة ─── */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowCreateModal(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800 rounded-t-2xl z-10">
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                <Plus className="w-5 h-5 text-riadah-500" />
                {t('addNew') || 'إضافة جديد'} - {locale === 'ar' ? TABS.find((t) => t.key === activeTab)?.labelAr : TABS.find((t) => t.key === activeTab)?.labelEn}
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5">
              {renderFormFields()}
              <div className="flex gap-3 pt-4 mt-4 border-t dark:border-gray-700">
                <button type="submit" disabled={saving}
                  className="flex-1 px-4 py-2.5 bg-riadah-500 dark:bg-riadah-700 text-white rounded-lg hover:bg-riadah-600 dark:hover:bg-riadah-600 transition-colors disabled:opacity-50 font-medium flex items-center justify-center gap-2">
                  {saving ? <><Spinner /> {t('saving') || 'جاري الحفظ...'}</> : t('create') || 'إنشاء'}
                </button>
                <button type="button" onClick={() => setShowCreateModal(false)}
                  className="flex-1 px-4 py-2.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors font-medium">
                  {t('cancel') || 'إلغاء'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── مودال التفاصيل ─── */}
      {showDetailModal && detailData && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setShowDetailModal(false)}>
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b dark:border-gray-700">
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('details') || 'التفاصيل'}</h3>
              <button onClick={() => setShowDetailModal(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              {Object.entries(detailData).filter(([k]) => !['id', 'created_at', 'updated_at'].includes(k)).map(([key, val]) => (
                val !== null && val !== undefined && val !== '' && (
                  <div key={key} className="flex justify-between text-sm">
                    <span className="text-gray-500 dark:text-gray-400">{key}</span>
                    <span className="font-medium text-gray-900 dark:text-gray-100">{String(val)}</span>
                  </div>
                )
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
