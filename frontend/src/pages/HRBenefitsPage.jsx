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

/* ─── Constants ─── */
const TABS = [
  { key: 'insurance', labelKey: 'hrben_tabInsurance', icon: Heart },
  { key: 'disciplinary', labelKey: 'hrben_tabDisciplinary', icon: Shield },
  { key: 'grievances', labelKey: 'hrben_tabGrievances', icon: MessageSquare },
  { key: 'offboarding', labelKey: 'hrben_tabOffboarding', icon: LogOut },
];

const SEVERITY_LEVELS = [
  { value: 1, label: 'Warning', labelKey: 'hrben_severityWarning', color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400' },
  { value: 2, label: 'Minor', labelKey: 'hrben_severityMinor', color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400' },
  { value: 3, label: 'Major', labelKey: 'hrben_severityMajor', color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400' },
  { value: 4, label: 'Critical', labelKey: 'hrben_severityCritical', color: 'bg-red-200 text-red-800 dark:bg-red-900/50 dark:text-red-300' },
];

const ACTION_TYPE_CHOICES = [
  { value: 'warning', label: 'Warning' },
  { value: 'verbal_warning', label: 'Verbal Warning' },
  { value: 'written_warning', label: 'Written Warning' },
  { value: 'suspension', label: 'Suspension' },
  { value: 'demotion', label: 'Demotion' },
  { value: 'termination', label: 'Termination' },
  { value: 'other', label: 'Other' },
];

const GRIEVANCE_TYPE_CHOICES = [
  { value: 'complaint', label: 'Complaint' },
  { value: 'suggestion', label: 'Suggestion' },
  { value: 'harassment', label: 'Harassment' },
  { value: 'discrimination', label: 'Discrimination' },
  { value: 'safety', label: 'Safety' },
  { value: 'salary', label: 'Salary' },
  { value: 'working_conditions', label: 'Working Conditions' },
  { value: 'other', label: 'Other' },
];

const OFFBOARDING_TYPE_CHOICES = [
  { value: 'resignation', label: 'Resignation' },
  { value: 'termination', label: 'Termination' },
  { value: 'retirement', label: 'Retirement' },
  { value: 'end_of_contract', label: 'End of Contract' },
];

const GRIEVANCE_STATUS = {
  submitted: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
 under_review: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
 investigating: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
 resolved: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
  rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
  closed: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
};

const OFFBOARDING_STATUS = {
  pending: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  in_progress: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  completed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
};

const STATUS_KEY_MAP = {
  submitted: 'hrben_statusSubmitted', under_review: 'hrben_statusUnderReview', investigating: 'hrben_statusInvestigating',
  resolved: 'hrben_statusResolved', rejected: 'hrben_statusRejected', closed: 'hrben_statusClosed',
  pending: 'hrben_statusPending', in_progress: 'hrben_statusInProgress', completed: 'hrben_statusCompleted',
};

const EMPTY_FORMS = {
  disciplinary: { employee: '', action_type: '', reason: '', severity_level: '1', incident_date: '', incident_description: '', witnesses: '' },
  grievances: { employee: '', grievance_type: '', description: '', priority: 'normal', resolution_requested: '', is_confidential: false },
  offboarding: { employee: '', offboarding_type: 'resignation', last_working_day: '', reason: '', notes: '' },
};

/* ─── Spinner ─── */
const Spinner = () => (
  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
);

export default function HRBenefitsPage() {
  const { t } = useI18n();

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
    return t(STATUS_KEY_MAP[status]) || status;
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
      toast.error(t('hrben_errorLoading'));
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
        toast.success(t('hrben_savedSuccessfully'));
        setShowCreateModal(false);
        fetchTabData();
      }
    } catch {
      toast.error(t('errorSavingData'));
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
              <label className={labelCls}>{t('hrben_employee')} *</label>
              <select value={form.employee} onChange={(e) => updateField('employee', e.target.value)} required className={selectCls}>
                <option value="">{t('selectEmployee')}</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>{t('hrben_actionType')} *</label>
                <select value={form.action_type} onChange={(e) => updateField('action_type', e.target.value)} required className={selectCls}>
                  <option value="">--</option>
                  {ACTION_TYPE_CHOICES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>{t('severity')}</label>
                <select value={form.severity_level} onChange={(e) => updateField('severity_level', e.target.value)} className={selectCls}>
                  {SEVERITY_LEVELS.map((s) => (
                    <option key={s.value} value={String(s.value)}>{t(s.labelKey)}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className={labelCls}>{t('hrben_incidentDate')} *</label>
              <input type="date" value={form.incident_date} onChange={(e) => updateField('incident_date', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t('hrben_reason')} *</label>
              <textarea value={form.reason} onChange={(e) => updateField('reason', e.target.value)} rows={3}
                className={`${inputCls} resize-none`} required />
            </div>
            <div>
              <label className={labelCls}>{t('hrben_incidentDescription')}</label>
              <textarea value={form.incident_description} onChange={(e) => updateField('incident_description', e.target.value)} rows={3}
                className={`${inputCls} resize-none`} />
            </div>
            <div>
              <label className={labelCls}>{t('hrben_witnesses')}</label>
              <input type="text" value={form.witnesses} onChange={(e) => updateField('witnesses', e.target.value)} className={inputCls} />
            </div>
          </div>
        );
      case 'grievances':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>{t('hrben_employee')} *</label>
              <select value={form.employee} onChange={(e) => updateField('employee', e.target.value)} required className={selectCls}>
                <option value="">{t('selectEmployee')}</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t('hrben_grievanceType')} *</label>
              <select value={form.grievance_type} onChange={(e) => updateField('grievance_type', e.target.value)} required className={selectCls}>
                <option value="">--</option>
                {GRIEVANCE_TYPE_CHOICES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t('description')}</label>
              <textarea value={form.description} onChange={(e) => updateField('description', e.target.value)} rows={4}
                className={`${inputCls} resize-none`} />
            </div>
            <div>
              <label className={labelCls}>{t('hrben_resolutionRequested')}</label>
              <textarea value={form.resolution_requested} onChange={(e) => updateField('resolution_requested', e.target.value)} rows={3}
                className={`${inputCls} resize-none`} />
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="is_confidential" checked={form.is_confidential} onChange={(e) => updateField('is_confidential', e.target.checked)}
                className="w-4 h-4 rounded border-gray-300 text-riadah-500 focus:ring-riadah-500" />
              <label htmlFor="is_confidential" className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('hrben_confidential')}</label>
            </div>
          </div>
        );
      case 'offboarding':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>{t('hrben_employee')} *</label>
              <select value={form.employee} onChange={(e) => updateField('employee', e.target.value)} required className={selectCls}>
                <option value="">{t('selectEmployee')}</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t('hrben_offboardingType')}</label>
              <select value={form.offboarding_type} onChange={(e) => updateField('offboarding_type', e.target.value)} className={selectCls}>
                {OFFBOARDING_TYPE_CHOICES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>{t('hrben_lastWorkingDay')}</label>
              <input type="date" value={form.last_working_day} onChange={(e) => updateField('last_working_day', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t('hrben_reason')} *</label>
              <textarea value={form.reason} onChange={(e) => updateField('reason', e.target.value)} rows={3}
                className={`${inputCls} resize-none`} required />
            </div>
            <div>
              <label className={labelCls}>{t('notes')}</label>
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
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t('hrben_availablePlans')}</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {insurancePlans.map((plan) => (
                <div key={plan.id} className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-3 border border-emerald-200 dark:border-emerald-800">
                  <p className="font-medium text-emerald-800 dark:text-emerald-300 text-sm">{plan.plan_name || '-'}</p>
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
                <th className="px-4 py-3 text-right font-medium">{t('hrben_employee')}</th>
                <th className="px-4 py-3 text-right font-medium">{t('hrben_plan')}</th>
                <th className="px-4 py-3 text-right font-medium">{t('hrben_enrollmentDate')}</th>
                <th className="px-4 py-3 text-right font-medium">{t('status')}</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData')}</td></tr>
              ) : items.map((item) => (
                <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.employee_name || '-'}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{item.plan_name || '-'}</td>
                  <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{item.start_date || '-'}</td>
                  <td className="px-4 py-3">
                    <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                      {item.status || t('active')}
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
            <th className="px-4 py-3 text-right font-medium">{t('hrben_employee')}</th>
            <th className="px-4 py-3 text-right font-medium">{t('hrben_actionType')}</th>
            <th className="px-4 py-3 text-right font-medium">{t('severity')}</th>
            <th className="px-4 py-3 text-right font-medium">{t('hrben_incidentDate')}</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData')}</td></tr>
          ) : items.map((item) => (
            <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
              <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.employee_name || '-'}</td>
              <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{item.action_type_display || item.action_type || '-'}</td>
              <td className="px-4 py-3">
                {item.severity_level != null && (
                  <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${SEVERITY_LEVELS.find((s) => s.value === Number(item.severity_level))?.color || ''}`}>
                    {t(SEVERITY_LEVELS.find((s) => s.value === Number(item.severity_level))?.labelKey) || item.severity_level}
                  </span>
                )}
              </td>
              <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{item.incident_date || '-'}</td>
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
            <th className="px-4 py-3 text-right font-medium">{t('hrben_employee')}</th>
            <th className="px-4 py-3 text-right font-medium">{t('hrben_subject')}</th>
            <th className="px-4 py-3 text-right font-medium">{t('date')}</th>
            <th className="px-4 py-3 text-right font-medium">{t('status')}</th>
            <th className="px-4 py-3 text-right font-medium">{t('actions')}</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData')}</td></tr>
          ) : items.map((item) => (
            <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
              <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.employee_name || '-'}</td>
              <td className="px-4 py-3 text-gray-600 dark:text-gray-300 max-w-[250px] truncate">{item.grievance_type_display || item.grievance_number || '-'}</td>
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
            <th className="px-4 py-3 text-right font-medium">{t('hrben_employee')}</th>
            <th className="px-4 py-3 text-right font-medium">{t('hrben_lastWorkingDay')}</th>
            <th className="px-4 py-3 text-right font-medium">{t('hrben_reason')}</th>
            <th className="px-4 py-3 text-right font-medium">{t('status')}</th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData')}</td></tr>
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
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('benefits')}</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">{t('hrben_manageBenefits')}</p>
        </div>
        {canCreate && (
          <button onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-riadah-500 dark:bg-riadah-700 text-white rounded-lg hover:bg-riadah-600 dark:hover:bg-riadah-600 transition-colors shadow-sm font-medium">
            <Plus className="w-5 h-5" />
            {t('hrben_addNew')}
          </button>
        )}
      </div>

      {/* ─── Search ─── */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-gray-500" />
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder={t('search')}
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
              {t(tab.labelKey)}
            </button>
          );
        })}
      </div>

      {/* ─── المحتوى ─── */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center p-12 text-gray-400 dark:text-gray-500 gap-3">
            <Spinner /><span>{t('loading')}</span>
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
                {t('hrben_addNew')} - {t(TABS.find((tb) => tb.key === activeTab)?.labelKey)}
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
                  {saving ? <><Spinner /> {t('saving')}</> : t('create')}
                </button>
                <button type="button" onClick={() => setShowCreateModal(false)}
                  className="flex-1 px-4 py-2.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors font-medium">
                  {t('cancel')}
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
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{t('hrben_grievanceDetails')}</h3>
              <button onClick={() => setShowDetailModal(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4">
                <h4 className="font-semibold text-gray-700 dark:text-gray-300 mb-2">{detailData.grievance_type_display || detailData.grievance_number || '-'}</h4>
                <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${GRIEVANCE_STATUS[detailData.status] || ''}`}>
                  {getStatusLabel(detailData.status)}
                </span>
              </div>
              {detailData.description && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-2">{t('description')}</p>
                  <p className="text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3">{detailData.description}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-gray-500 dark:text-gray-400">{t('hrben_employee')}</span>
                  <p className="font-medium text-gray-900 dark:text-gray-100">{detailData.employee_name || '-'}</p>
                </div>
                <div>
                  <span className="text-gray-500 dark:text-gray-400">{t('date')}</span>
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
