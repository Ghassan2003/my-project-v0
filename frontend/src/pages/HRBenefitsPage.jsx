/**
 * HRBenefitsPage - صفحة إدارة مزايا الموظفين.
 * تأمين صحي، إجراءات تأديبية، شكاوى، إنهاء خدمة.
 * يدعم الوضع الداكن و i18n (RTL العربية/الإنجليزية).
 */

import { useState, useCallback, useEffect } from 'react';
import { benefitsAPI, employeesAPI } from '../api';
import toast from 'react-hot-toast';
import {
  Heart, AlertTriangle, MessageSquare, LogOut, Plus, X,
  Search, Eye, Users, Shield, Loader2, ChevronDown, ChevronUp,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

/* ─── الثوابت ─── */
const TABS = [
  { key: 'insurance', labelAr: 'تأمين صحي', labelEn: 'Health Insurance', icon: Heart },
  { key: 'disciplinary', labelAr: 'إجراءات تأديبية', labelEn: 'Disciplinary Actions', icon: Shield },
  { key: 'grievances', labelAr: 'شكاوى', labelEn: 'Grievances', icon: MessageSquare },
  { key: 'offboarding', labelAr: 'إنهاء خدمة', labelEn: 'Offboarding', icon: LogOut },
];

const SEVERITY_LEVELS = [
  { value: 'warning', labelAr: 'تحذير', labelEn: 'Warning', color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' },
  { value: 'minor', labelAr: 'خفيف', labelEn: 'Minor', color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400' },
  { value: 'major', labelAr: 'كبير', labelEn: 'Major', color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
  { value: 'critical', labelAr: 'خطير', labelEn: 'Critical', color: 'bg-red-200 text-red-800 dark:bg-red-900/50 dark:text-red-300' },
];

const GRIEVANCE_STATUS = {
  open: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  in_progress: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  resolved: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  closed: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
};

const OFFBOARDING_STATUS = {
  pending: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  in_progress: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  completed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
};

const STATUS_LABELS_AR = {
  open: 'مفتوح', in_progress: 'قيد التنفيذ', resolved: 'تم الحل', closed: 'مغلق',
  pending: 'معلق', completed: 'مكتمل',
};
const STATUS_LABELS_EN = {
  open: 'Open', in_progress: 'In Progress', resolved: 'Resolved', closed: 'Closed',
  pending: 'Pending', completed: 'Completed',
};

const EMPTY_FORMS = {
  disciplinary: { employee: '', violation_type: '', description: '', severity: 'warning', action_taken: '', date: '' },
  grievances: { employee: '', subject: '', description: '', priority: 'medium', status: 'open' },
  offboarding: { employee: '', last_working_day: '', reason: '', notes: '', status: 'pending' },
};

/* ─── Spinner ─── */
const Spinner = () => (
  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
);

export default function HRBenefitsPage() {
  const { t, locale } = useI18n();

  const [activeTab, setActiveTab] = useState('insurance');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailData, setDetailData] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState('');

  /* ─── بيانات كل علامة تبويب ─── */
  const [insurancePlans, setInsurancePlans] = useState([]);
  const [employeeInsurance, setEmployeeInsurance] = useState([]);
  const [disciplinaryActions, setDisciplinaryActions] = useState([]);
  const [grievances, setGrievances] = useState([]);
  const [offboardingRecords, setOffboardingRecords] = useState([]);

  const [form, setForm] = useState({ ...EMPTY_FORMS.disciplinary });

  /* ─── أنماط الإدخال ─── */
  const inputCls =
    'w-full px-3 py-2.5 border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-riadah-500 focus:border-transparent outline-none transition-colors';
  const selectCls =
    'w-full px-3 py-2.5 border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-riadah-500 focus:border-transparent outline-none bg-white dark:bg-gray-700 transition-colors';
  const labelCls = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';

  // ──────────────────────── Helpers ────────────────────────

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
      case 'insurance': return employeeInsurance;
      case 'disciplinary': return disciplinaryActions;
      case 'grievances': return grievances;
      case 'offboarding': return offboardingRecords;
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
      switch (activeTab) {
        case 'insurance': {
          const [plansRes, empInsRes] = await Promise.all([
            benefitsAPI.getInsurancePlans(),
            benefitsAPI.getEmployeeInsurance(),
          ]);
          setInsurancePlans(plansRes.data.results || plansRes.data || []);
          setEmployeeInsurance(empInsRes.data.results || empInsRes.data || []);
          break;
        }
        case 'disciplinary': {
          const res = await benefitsAPI.getDisciplinaryActions();
          setDisciplinaryActions(res.data.results || res.data || []);
          break;
        }
        case 'grievances': {
          const res = await benefitsAPI.getGrievances();
          setGrievances(res.data.results || res.data || []);
          break;
        }
        case 'offboarding': {
          const res = await benefitsAPI.getOffboarding();
          setOffboardingRecords(res.data.results || res.data || []);
          break;
        }
      }
    } catch {
      toast.error(t('errorLoadingData') || 'خطأ في تحميل البيانات');
    } finally {
      setLoading(false);
    }
  }, [activeTab, t]);

  useEffect(() => { fetchEmployees(); }, [fetchEmployees]);
  useEffect(() => { fetchTabData(); }, [fetchTabData]);

  // ──────────────────────── Actions ────────────────────────

  const openCreateModal = () => {
    setForm({ ...EMPTY_FORMS[activeTab] || {} });
    setShowCreateModal(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const apiMap = {
        disciplinary: benefitsAPI.createDisciplinaryAction,
        grievances: benefitsAPI.createGrievance,
        offboarding: benefitsAPI.createOffboarding,
      };
      if (apiMap[activeTab]) {
        await apiMap[activeTab](form);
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

  const openGrievanceDetail = async (item) => {
    try {
      const res = await benefitsAPI.getGrievance(item.id);
      setDetailData(res.data);
    } catch {
      setDetailData(item);
    }
    setShowDetailModal(true);
  };

  // ──────────────────────── Render Form Fields ────────────────────────

  const renderFormFields = () => {
    switch (activeTab) {
      case 'disciplinary':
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
                <label className={labelCls}>{t('violationType') || 'نوع المخالفة'}</label>
                <input type="text" value={form.violation_type} onChange={(e) => updateField('violation_type', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{t('severity') || 'الشدة'}</label>
                <select value={form.severity} onChange={(e) => updateField('severity', e.target.value)} className={selectCls}>
                  {SEVERITY_LEVELS.map((s) => (
                    <option key={s.value} value={s.value}>{locale === 'ar' ? s.labelAr : s.labelEn}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls}>{t('description') || 'الوصف'}</label>
              <textarea value={form.description} onChange={(e) => updateField('description', e.target.value)} rows={3}
                className={`${inputCls} resize-none`} />
            </div>
            <div>
              <label className={labelCls}>{t('actionTaken') || 'الإجراء المتخذ'}</label>
              <textarea value={form.action_taken} onChange={(e) => updateField('action_taken', e.target.value)} rows={2}
                className={`${inputCls} resize-none`} />
            </div>
            <div>
              <label className={labelCls}>{t('date') || 'التاريخ'}</label>
              <input type="date" value={form.date} onChange={(e) => updateField('date', e.target.value)} className={inputCls} />
            </div>
          </div>
        );
      case 'grievances':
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
            <div>
              <label className={labelCls}>{t('subject') || 'الموضوع'} *</label>
              <input type="text" value={form.subject} onChange={(e) => updateField('subject', e.target.value)} required className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t('description') || 'الوصف'}</label>
              <textarea value={form.description} onChange={(e) => updateField('description', e.target.value)} rows={4}
                className={`${inputCls} resize-none`} />
            </div>
          </div>
        );
      case 'offboarding':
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
            <div>
              <label className={labelCls}>{t('lastWorkingDay') || 'آخر يوم عمل'}</label>
              <input type="date" value={form.last_working_day} onChange={(e) => updateField('last_working_day', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t('reason') || 'السبب'} *</label>
              <textarea value={form.reason} onChange={(e) => updateField('reason', e.target.value)} rows={3}
                className={`${inputCls} resize-none`} required />
            </div>
            <div>
              <label className={labelCls}>{t('notes') || 'ملاحظات'}</label>
              <textarea value={form.notes} onChange={(e) => updateField('notes', e.target.value)} rows={2}
                className={`${inputCls} resize-none`} />
            </div>
          </div>
        );
      default: return null;
    }
  };

  // ──────────────────────── Render Tables ────────────────────────

  const renderInsuranceTab = () => {
    const items = filterBySearch(employeeInsurance);
    return (
      <>
        {/* Insurance Plans Summary */}
        {insurancePlans.length > 0 && (
          <div className="p-4 border-b dark:border-gray-700">
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t('availablePlans') || 'الخطط المتاحة'}</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {insurancePlans.map((plan) => (
                <div key={plan.id} className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-3 border border-emerald-200 dark:border-emerald-800">
                  <p className="font-medium text-emerald-800 dark:text-emerald-300 text-sm">{plan.name || '-'}</p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">{plan.provider || plan.insurance_provider || '-'}</p>
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
                <th className="px-4 py-3 text-right font-medium">{t('employee') || 'الموظف'}</th>
                <th className="px-4 py-3 text-right font-medium">{t('plan') || 'الخطة'}</th>
                <th className="px-4 py-3 text-right font-medium">{t('enrollmentDate') || 'تاريخ التسجيل'}</th>
                <th className="px-4 py-3 text-right font-medium">{t('status') || 'الحالة'}</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData') || 'لا توجد بيانات'}</td></tr>
              ) : items.map((item) => (
                <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.employee_name || '-'}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{item.plan_name || item.plan || '-'}</td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{item.enrollment_date || '-'}</td>
                  <td className="px-4 py-3">
                    <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                      {item.status || (locale === 'ar' ? 'نشط' : 'Active')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  };

  const renderDisciplinaryTable = (items) => (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
            <th className="px-4 py-3 text-right font-medium">{t('employee') || 'الموظف'}</th>
            <th className="px-4 py-3 text-right font-medium">{t('violationType') || 'نوع المخالفة'}</th>
            <th className="px-4 py-3 text-right font-medium">{t('severity') || 'الشدة'}</th>
            <th className="px-4 py-3 text-right font-medium">{t('actionTaken') || 'الإجراء المتخذ'}</th>
            <th className="px-4 py-3 text-right font-medium">{t('date') || 'التاريخ'}</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData') || 'لا توجد بيانات'}</td></tr>
          ) : items.map((item) => (
            <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
              <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.employee_name || '-'}</td>
              <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{item.violation_type || '-'}</td>
              <td className="px-4 py-3">
                {item.severity && (
                  <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${SEVERITY_LEVELS.find((s) => s.value === item.severity)?.color || ''}`}>
                    {locale === 'ar' ? SEVERITY_LEVELS.find((s) => s.value === item.severity)?.labelAr : SEVERITY_LEVELS.find((s) => s.value === item.severity)?.labelEn}
                  </span>
                )}
              </td>
              <td className="px-4 py-3 text-gray-600 dark:text-gray-300 max-w-[200px] truncate">{item.action_taken || '-'}</td>
              <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{item.date || '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderGrievancesTable = (items) => (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
            <th className="px-4 py-3 text-right font-medium">{t('employee') || 'الموظف'}</th>
            <th className="px-4 py-3 text-right font-medium">{t('subject') || 'الموضوع'}</th>
            <th className="px-4 py-3 text-right font-medium">{t('date') || 'التاريخ'}</th>
            <th className="px-4 py-3 text-right font-medium">{t('status') || 'الحالة'}</th>
            <th className="px-4 py-3 text-right font-medium">{t('actions') || 'الإجراءات'}</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData') || 'لا توجد بيانات'}</td></tr>
          ) : items.map((item) => (
            <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
              <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.employee_name || '-'}</td>
              <td className="px-4 py-3 text-gray-600 dark:text-gray-300 max-w-[250px] truncate">{item.subject || '-'}</td>
              <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{item.created_at ? item.created_at.substring(0, 10) : '-'}</td>
              <td className="px-4 py-3">
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${GRIEVANCE_STATUS[item.status] || ''}`}>
                  {getStatusLabel(item.status)}
                </span>
              </td>
              <td className="px-4 py-3">
                <button onClick={() => openGrievanceDetail(item)} className="text-riadah-500 dark:text-riadah-400 hover:text-riadah-700 p-1.5 rounded-lg hover:bg-riadah-50 dark:hover:bg-riadah-900/20 transition-colors">
                  <Eye className="w-4 h-4" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const renderOffboardingTable = (items) => (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
            <th className="px-4 py-3 text-right font-medium">{t('employee') || 'الموظف'}</th>
            <th className="px-4 py-3 text-right font-medium">{t('lastWorkingDay') || 'آخر يوم عمل'}</th>
            <th className="px-4 py-3 text-right font-medium">{t('reason') || 'السبب'}</th>
            <th className="px-4 py-3 text-right font-medium">{t('status') || 'الحالة'}</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData') || 'لا توجد بيانات'}</td></tr>
          ) : items.map((item) => (
            <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
              <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.employee_name || '-'}</td>
              <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{item.last_working_day || '-'}</td>
              <td className="px-4 py-3 text-gray-600 dark:text-gray-300 max-w-[200px] truncate">{item.reason || '-'}</td>
              <td className="px-4 py-3">
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${OFFBOARDING_STATUS[item.status] || ''}`}>
                  {getStatusLabel(item.status)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  const getTabContent = () => {
    switch (activeTab) {
      case 'insurance': return renderInsuranceTab();
      case 'disciplinary': return renderDisciplinaryTable(filterBySearch(disciplinaryActions));
      case 'grievances': return renderGrievancesTable(filterBySearch(grievances));
      case 'offboarding': return renderOffboardingTable(filterBySearch(offboardingRecords));
      default: return null;
    }
  };

  const canCreate = activeTab === 'disciplinary' || activeTab === 'grievances' || activeTab === 'offboarding';

  // ──────────────────────── Render ────────────────────────

  return (
    <div className="space-y-6">
      {/* ─── العنوان ─── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('benefits') || 'المزايا والشؤون الموظفية'}</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">{t('manageBenefits') || 'إدارة التأمين التأديبي والشكاوى وإنهاء الخدمة'}</p>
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

      {/* ─── المحتوى ─── */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-12 text-gray-400 dark:text-gray-500 gap-3">
            <Spinner /><span>{t('loading') || 'جاري التحميل...'}</span>
          </div>
        ) : (
          getTabContent()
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
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('grievanceDetails') || 'تفاصيل الشكوى'}</h3>
              <button onClick={() => setShowDetailModal(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4">
                <h4 className="font-semibold text-gray-700 dark:text-gray-300 mb-2">{detailData.subject || '-'}</h4>
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${GRIEVANCE_STATUS[detailData.status] || ''}`}>
                  {getStatusLabel(detailData.status)}
                </span>
              </div>
              {detailData.description && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-2">{t('description') || 'الوصف'}</p>
                  <p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3">{detailData.description}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-gray-500 dark:text-gray-400">{t('employee') || 'الموظف'}</span>
                  <p className="font-medium text-gray-900 dark:text-gray-100">{detailData.employee_name || '-'}</p>
                </div>
                <div>
                  <span className="text-gray-500 dark:text-gray-400">{t('date') || 'التاريخ'}</span>
                  <p className="font-medium text-gray-900 dark:text-gray-100">{detailData.created_at ? detailData.created_at.substring(0, 10) : '-'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
