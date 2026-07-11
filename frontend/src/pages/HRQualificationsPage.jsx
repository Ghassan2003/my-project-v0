/**
 * HRQualificationsPage - صفحة إدارة مؤهلات الموظفين.
 * تعليم، خبرة، مهارات، لغات، شهادات.
 * يدعم الوضع الداكن و i18n (RTL العربية/الإنجليزية).
 */

import { useState, useCallback, useEffect } from 'react';
import { qualificationsAPI, employeesAPI } from '../api';
import toast from 'react-hot-toast';
import {
  GraduationCap, Briefcase, Code, Globe, Award, Plus, X,
  Search, Users, Loader2, Trash2, ChevronDown, ChevronUp,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

/* ─── الثوابت ─── */
const TABS = [
  { key: 'education', labelKey: 'hrqual_tab_education', icon: GraduationCap },
  { key: 'experience', labelKey: 'hrqual_tab_experience', icon: Briefcase },
  { key: 'skills', labelKey: 'hrqual_tab_skills', icon: Code },
  { key: 'languages', labelKey: 'hrqual_tab_languages', icon: Globe },
  { key: 'certifications', labelKey: 'hrqual_tab_certifications', icon: Award },
];

const SKILL_LEVELS = [
  { value: 'beginner', labelKey: 'hrqual_level_beginner' },
  { value: 'intermediate', labelKey: 'hrqual_level_intermediate' },
  { value: 'advanced', labelKey: 'hrqual_level_advanced' },
  { value: 'expert', labelKey: 'hrqual_level_expert' },
];

const LANGUAGE_PROFICIENCY = [
  { value: 'basic', labelKey: 'hrqual_prof_basic' },
  { value: 'intermediate', labelKey: 'hrqual_prof_intermediate' },
  { value: 'advanced', labelKey: 'hrqual_prof_advanced' },
  { value: 'fluent', labelKey: 'hrqual_prof_fluent' },
  { value: 'native', labelKey: 'hrqual_prof_native' },
];

const LEVEL_COLORS = {
  beginner: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  intermediate: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  advanced: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  expert: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
  basic: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  fluent: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  native: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400',
};

const EMPTY_FORMS = {
  education: { employee: '', institution: '', degree: '', major: '', graduation_date: '' },
  experience: { employee: '', company_name: '', position: '', start_date: '', end_date: '', responsibilities: '' },
  skills: { employee: '', skill_name: '', proficiency_level: 'intermediate', years_of_experience: '' },
  languages: { employee: '', language: '', proficiency: 'intermediate' },
  certifications: { employee: '', name: '', issuing_organization: '', issue_date: '', expiry_date: '', certificate_number: '' },
};

/* ─── Spinner ─── */
const Spinner = () => (
  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
);

export default function HRQualificationsPage() {
  const { t, locale } = useI18n();
  const numLocale = locale === 'ar' ? 'ar-SA' : 'en-US';

  const [activeTab, setActiveTab] = useState('education');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [employees, setEmployees] = useState([]);

  /* ─── بيانات كل علامة تبويب ─── */
  const [education, setEducation] = useState([]);
  const [experience, setExperience] = useState([]);
  const [skills, setSkills] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [certifications, setCertifications] = useState([]);

  const [form, setForm] = useState({ ...EMPTY_FORMS.education });
  const [selectedEmployee, setSelectedEmployee] = useState('');
  const [search, setSearch] = useState('');

  /* ─── أنماط الإدخال ─── */
  const inputCls =
    'w-full px-3 py-2.5 border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-riadah-500 focus:border-transparent outline-none transition-colors';
  const selectCls =
    'w-full px-3 py-2.5 border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-riadah-500 focus:border-transparent outline-none bg-white dark:bg-gray-700 transition-colors';
  const labelCls = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';

  // ──────────────────────── Data Fetching ────────────────────────

  const fetchEmployees = useCallback(async () => {
    try {
      const res = await employeesAPI.list({ page_size: 200 });
      setEmployees(res.data.results || res.data || []);
    } catch { /* ignore */ }
  }, []);

  const fetchTabData = useCallback(async () => {
    if (!selectedEmployee) return;
    setLoading(true);
    try {
      const params = {};
      const resMap = {
        education: qualificationsAPI.getEducation(selectedEmployee),
        experience: qualificationsAPI.getExperience(selectedEmployee),
        skills: qualificationsAPI.getSkills(selectedEmployee),
        languages: qualificationsAPI.getLanguages(selectedEmployee),
        certifications: qualificationsAPI.getCertifications(selectedEmployee),
      };
      const res = await resMap[activeTab];
      const data = res.data.results || res.data || [];
      if (activeTab === 'education') setEducation(data);
      else if (activeTab === 'experience') setExperience(data);
      else if (activeTab === 'skills') setSkills(data);
      else if (activeTab === 'languages') setLanguages(data);
      else if (activeTab === 'certifications') setCertifications(data);
    } catch {
      toast.error(t('hrqual_error_loading'));
    } finally {
      setLoading(false);
    }
  }, [activeTab, selectedEmployee, t]);

  useEffect(() => { fetchEmployees(); }, [fetchEmployees]);
  useEffect(() => { fetchTabData(); }, [fetchTabData]);

  // ──────────────────────── Helpers ────────────────────────

  const getCurrentData = () => {
    switch (activeTab) {
      case 'education': return education;
      case 'experience': return experience;
      case 'skills': return skills;
      case 'languages': return languages;
      case 'certifications': return certifications;
      default: return [];
    }
  };

  const getLevelLabel = (value) => {
    const all = [...SKILL_LEVELS, ...LANGUAGE_PROFICIENCY];
    const found = all.find((l) => l.value === value);
    return found ? t(found.labelKey) : value;
  };

  const filterBySearch = (items) => {
    if (!search) return items;
    const q = search.toLowerCase();
    return items.filter((item) =>
      Object.values(item).some((v) =>
        v && String(v).toLowerCase().includes(q)
      )
    );
  };

  // ──────────────────────── Create Handlers ────────────────────────

  const openCreateModal = () => {
    setForm({ ...EMPTY_FORMS[activeTab], employee: selectedEmployee });
    setShowCreateModal(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.employee) {
      toast.error(t('selectEmployee'));
      return;
    }
    setSaving(true);
    try {
      const apiMap = {
        education: qualificationsAPI.addEducation,
        experience: qualificationsAPI.addExperience,
        skills: qualificationsAPI.addSkill,
        languages: qualificationsAPI.addLanguage,
        certifications: qualificationsAPI.addCertification,
      };
      await apiMap[activeTab](form);
      toast.success(t('hrqual_saved_success'));
      setShowCreateModal(false);
      fetchTabData();
    } catch {
      toast.error(t('errorSavingData'));
    } finally {
      setSaving(false);
    }
  };

  const updateField = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const handleEmployeeChange = (empId) => {
    setSelectedEmployee(empId);
  };

  // ──────────────────────── Render Table Rows ────────────────────────

  const renderEducationRows = (items) => items.length === 0 ? (
    <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData')}</td></tr>
  ) : items.map((item) => (
    <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
      <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.institution || '-'}</td>
      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{item.degree || '-'}</td>
      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{item.major || '-'}</td>
      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 text-sm">{item.graduation_date || '-'}</td>
    </tr>
  ));

  const renderExperienceRows = (items) => items.length === 0 ? (
    <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData')}</td></tr>
  ) : items.map((item) => (
    <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
      <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.company_name || '-'}</td>
      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{item.position || '-'}</td>
      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 text-sm">{item.start_date || '-'}</td>
      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 text-sm">{item.end_date || '-'}</td>
      <td className="px-4 py-3 text-gray-600 dark:text-gray-300 max-w-[200px] truncate">{item.responsibilities || '-'}</td>
    </tr>
  ));

  const renderSkillsRows = (items) => items.length === 0 ? (
    <tr><td colSpan={4} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData')}</td></tr>
  ) : items.map((item) => (
    <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
      <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.skill_name || '-'}</td>
      <td className="px-4 py-3">
        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${LEVEL_COLORS[item.proficiency_level] || ''}`}>
          {getLevelLabel(item.proficiency_level)}
        </span>
      </td>
      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{item.years_of_experience ? Number(item.years_of_experience).toLocaleString(numLocale) : '-'}</td>
      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 text-xs">{t('hrqual_years')}</td>
    </tr>
  ));

  const renderLanguagesRows = (items) => items.length === 0 ? (
    <tr><td colSpan={3} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData')}</td></tr>
  ) : items.map((item) => (
    <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
      <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.language || '-'}</td>
      <td className="px-4 py-3">
        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${LEVEL_COLORS[item.proficiency] || ''}`}>
          {getLevelLabel(item.proficiency)}
        </span>
      </td>
      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 text-xs">{item.certificate_name || '-'}</td>
    </tr>
  ));

  const renderCertificationsRows = (items) => items.length === 0 ? (
    <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400 dark:text-gray-500">{t('noData')}</td></tr>
  ) : items.map((item) => (
    <tr key={item.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
      <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{item.name || '-'}</td>
      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{item.issuing_organization || '-'}</td>
      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 text-sm">{item.issue_date || '-'}</td>
      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 text-sm">{item.expiry_date || '-'}</td>
      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 font-mono text-xs">{item.certificate_number || '-'}</td>
    </tr>
  ));

  const getTableHeaders = () => {
    switch (activeTab) {
      case 'education':
        return [
          t('institution'), t('degree'), t('major'),
          t('graduationDate'),
        ];
      case 'experience':
        return [
          t('hrqual_company'), t('position'),
          t('startDate'), t('endDate'),
          t('hrqual_responsibilities'),
        ];
      case 'skills':
        return [t('skillName'), t('hrqual_level_label'), t('hrqual_years_of_experience'), ''];
      case 'languages':
        return [t('language'), t('proficiency'), t('hrqual_certificate')];
      case 'certifications':
        return [
          t('hrqual_cert_name'), t('issuingOrganization'),
          t('hrqual_issue_date'), t('hrqual_expiry_date'),
          t('certificateNumber'),
        ];
      default: return [];
    }
  };

  const getRowsRenderer = () => {
    switch (activeTab) {
      case 'education': return renderEducationRows;
      case 'experience': return renderExperienceRows;
      case 'skills': return renderSkillsRows;
      case 'languages': return renderLanguagesRows;
      case 'certifications': return renderCertificationsRows;
      default: return () => null;
    }
  };

  // ──────────────────────── Render Form Fields ────────────────────────

  const renderFormFields = () => {
    switch (activeTab) {
      case 'education':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>{t('institution')} *</label>
              <input type="text" value={form.institution} onChange={(e) => updateField('institution', e.target.value)} required className={inputCls} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>{t('degree')} *</label>
                <input type="text" value={form.degree} onChange={(e) => updateField('degree', e.target.value)} required className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{t('major')}</label>
                <input type="text" value={form.major} onChange={(e) => updateField('major', e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className={labelCls}>{t('graduationDate')}</label>
              <input type="date" value={form.graduation_date} onChange={(e) => updateField('graduation_date', e.target.value)} className={inputCls} />
            </div>
          </div>
        );
      case 'experience':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>{t('hrqual_company')} *</label>
                <input type="text" value={form.company_name} onChange={(e) => updateField('company_name', e.target.value)} required className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{t('position')} *</label>
                <input type="text" value={form.position} onChange={(e) => updateField('position', e.target.value)} required className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>{t('startDate')}</label>
                <input type="date" value={form.start_date} onChange={(e) => updateField('start_date', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{t('endDate')}</label>
                <input type="date" value={form.end_date} onChange={(e) => updateField('end_date', e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className={labelCls}>{t('hrqual_responsibilities')}</label>
              <textarea value={form.responsibilities} onChange={(e) => updateField('responsibilities', e.target.value)} rows={3}
                className={`${inputCls} resize-none`} />
            </div>
          </div>
        );
      case 'skills':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>{t('skillName')} *</label>
              <input type="text" value={form.skill_name} onChange={(e) => updateField('skill_name', e.target.value)} required className={inputCls} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>{t('hrqual_level_label')}</label>
                <select value={form.proficiency_level} onChange={(e) => updateField('proficiency_level', e.target.value)} className={selectCls}>
                  {SKILL_LEVELS.map((l) => (
                    <option key={l.value} value={l.value}>{t(l.labelKey)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>{t('hrqual_years_of_experience')}</label>
                <input type="number" min="0" value={form.years_of_experience} onChange={(e) => updateField('years_of_experience', e.target.value)} className={inputCls} />
              </div>
            </div>
          </div>
        );
      case 'languages':
        return (
          <div className="space-y-4">
            <div>
              <label className={labelCls}>{t('language')} *</label>
              <input type="text" value={form.language} onChange={(e) => updateField('language', e.target.value)} required className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>{t('proficiency')}</label>
              <select value={form.proficiency} onChange={(e) => updateField('proficiency', e.target.value)} className={selectCls}>
                {LANGUAGE_PROFICIENCY.map((l) => (
                  <option key={l.value} value={l.value}>{t(l.labelKey)}</option>
                ))}
              </select>
            </div>
          </div>
        );
      case 'certifications':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>{t('hrqual_cert_name')} *</label>
                <input type="text" value={form.name} onChange={(e) => updateField('name', e.target.value)} required className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{t('issuingOrganization')}</label>
                <input type="text" value={form.issuing_organization} onChange={(e) => updateField('issuing_organization', e.target.value)} className={inputCls} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={labelCls}>{t('hrqual_issue_date')}</label>
                <input type="date" value={form.issue_date} onChange={(e) => updateField('issue_date', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{t('hrqual_expiry_date')}</label>
                <input type="date" value={form.expiry_date} onChange={(e) => updateField('expiry_date', e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>{t('certificateNumber')}</label>
                <input type="text" value={form.certificate_number} onChange={(e) => updateField('certificate_number', e.target.value)} className={inputCls} />
              </div>
            </div>
          </div>
        );
      default: return null;
    }
  };

  const headers = getTableHeaders();
  const rowsRenderer = getRowsRenderer();
  const filteredData = filterBySearch(getCurrentData());

  // ──────────────────────── Render ────────────────────────

  return (
    <div className="space-y-6">
      {/* ─── العنوان ─── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('qualifications')}</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">{t('hrqual_manage_desc')}</p>
        </div>
      </div>

      {/* ─── اختيار الموظف ─── */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1">
            <label className={labelCls}>{t('selectEmployee')} *</label>
            <select
              value={selectedEmployee}
              onChange={(e) => handleEmployeeChange(e.target.value)}
              className={selectCls}
            >
              <option value="">{t('hrqual_all_employees')}</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.full_name || emp.employee_number}</option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <label className={labelCls}>{t('search')}</label>
            <div className="relative">
              <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-gray-500" />
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
                placeholder={t('search')}
                className="w-full pr-10 pl-4 py-2.5 border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-riadah-500 focus:border-transparent outline-none" />
            </div>
          </div>
          {selectedEmployee && (
            <button onClick={openCreateModal}
              className="flex items-center gap-2 px-4 py-2.5 bg-riadah-500 dark:bg-riadah-700 text-white rounded-lg hover:bg-riadah-600 dark:hover:bg-riadah-600 transition-colors shadow-sm font-medium whitespace-nowrap">
              <Plus className="w-4 h-4" />
              {t('hrqual_add_new')}
            </button>
          )}
        </div>
      </div>

      {/* ─── علامات التبويب ─── */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-riadah-500 dark:bg-riadah-700 text-white shadow-sm'
                  : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-600'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t(tab.labelKey)}
            </button>
          );
        })}
      </div>

      {/* ─── الجدول ─── */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {!selectedEmployee ? (
          <div className="flex flex-col items-center justify-center p-12 text-gray-400 dark:text-gray-500 gap-3">
            <Users className="w-12 h-12" />
            <p>{t('hrqual_select_first')}</p>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center p-12 text-gray-400 dark:text-gray-500 gap-3">
            <Spinner /><span>{t('loading')}</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
                  {headers.map((h, i) => (
                    <th key={i} className="px-4 py-3 text-right font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>{rowsRenderer(filteredData)}</tbody>
            </table>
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
                {t('hrqual_add_new')} - {(() => { const tb = TABS.find((tb) => tb.key === activeTab); return tb ? t(tb.labelKey) : ''; })()}
              </h3>
              <button onClick={() => setShowCreateModal(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5">
              {/* Employee selector in form if not pre-selected */}
              {!selectedEmployee && (
                <div className="mb-4">
                  <label className={labelCls}>{t('selectEmployee')} *</label>
                  <select value={form.employee} onChange={(e) => updateField('employee', e.target.value)} required className={selectCls}>
                    <option value="">{t('selectEmployee')}</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                    ))}
                  </select>
                </div>
              )}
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
    </div>
  );
}