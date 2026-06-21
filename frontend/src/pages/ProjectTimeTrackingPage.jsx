/**
 * Project Time Tracking page - track time entries for projects.
 * Features: list time entries, create time entry modal, delete entry, time report summary.
 * Supports dark mode and i18n.
 */

import { useState, useEffect, useCallback } from 'react';
import { projectTimeAPI, projectsAPI, employeesAPI } from '../api';
import { useI18n } from '../i18n/I18nContext';
import {
  Clock, Plus, Search, Trash2, X, Save, Loader2,
  AlertTriangle, Filter, CalendarDays, FolderKanban,
  User, Timer, BarChart3,
} from 'lucide-react';
import toast from 'react-hot-toast';

const emptyEntryForm = {
  project: '',
  employee: '',
  date: '',
  hours: '',
  description: '',
  activity_type: 'development',
};

export default function ProjectTimeTrackingPage() {
  const { t, locale } = useI18n();

  const ACTIVITY_TYPES = {
    development:   { label: t('development') || 'تطوير',    color: 'bg-riadah-100 text-riadah-700 dark:bg-riadah-900/30 dark:text-accent-300' },
    design:         { label: t('design') || 'تصميم',       color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' },
    testing:        { label: t('testing') || 'اختبار',      color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' },
    meeting:        { label: t('meeting') || 'اجتماع',      color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
    documentation:  { label: t('documentation') || 'توثيق',  color: 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300' },
    review:         { label: t('review') || 'مراجعة',      color: 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300' },
    other:          { label: t('other') || 'أخرى',        color: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300' },
  };

  const numLocale = locale === 'ar' ? 'ar-SA' : 'en-US';

  const [entries, setEntries] = useState([]);
  const [projects, setProjects] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState('');

  // Time report summary
  const [timeReport, setTimeReport] = useState([]);
  const [loadingReport, setLoadingReport] = useState(false);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(emptyEntryForm);
  const [formErrors, setFormErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);

  // Delete confirmation
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Fetch projects for dropdown
  useEffect(() => {
    const fetchDropdowns = async () => {
      try {
        const [projRes, empRes] = await Promise.all([
          projectsAPI.list({ page_size: 200 }),
          employeesAPI.list({ page_size: 200 }),
        ]);
        setProjects(projRes.data.results || (Array.isArray(projRes.data) ? projRes.data : []));
        setEmployees(empRes.data.results || (Array.isArray(empRes.data) ? empRes.data : []));
      } catch { /* silent */ }
    };
    fetchDropdowns();
  }, []);

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    try {
      const response = await projectTimeAPI.entries();
      const data = response.data;
      setEntries(data.results || (Array.isArray(data) ? data : []));
    } catch {
      toast.error(t('failedLoadingTimeEntries') || 'فشل تحميل سجلات الوقت');
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  // Fetch time report
  const fetchTimeReport = useCallback(async () => {
    setLoadingReport(true);
    try {
      const response = await projectTimeAPI.report();
      const data = response.data;
      setTimeReport(data.results || (Array.isArray(data) ? data : []));
    } catch {
      // Report may not be available
      setTimeReport([]);
    } finally {
      setLoadingReport(false);
    }
  }, [t]);

  useEffect(() => { fetchTimeReport(); }, [fetchTimeReport]);

  const handleSearch = (e) => {
    setSearchTerm(e.target.value);
  };

  // Filter entries client-side
  const filteredEntries = entries.filter((entry) => {
    const matchSearch = !searchTerm ||
      (entry.description || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (entry.project_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (entry.employee_name || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchProject = !projectFilter || entry.project === parseInt(projectFilter);
    const matchEmployee = !employeeFilter || entry.employee === parseInt(employeeFilter);
    return matchSearch && matchProject && matchEmployee;
  });

  // Compute summary totals
  const totalHours = filteredEntries.reduce((sum, e) => sum + (e.hours || 0), 0);

  const openCreateModal = () => {
    setFormData(emptyEntryForm);
    setFormErrors({});
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setFormData(emptyEntryForm);
    setFormErrors({});
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.project) errors.project = t('projectRequired') || 'المشروع مطلوب';
    if (!formData.employee) errors.employee = t('employeeRequired') || 'الموظف مطلوب';
    if (!formData.date) errors.date = t('dateRequired') || 'التاريخ مطلوب';
    if (!formData.hours || parseFloat(formData.hours) <= 0) errors.hours = t('hoursRequired') || 'الساعات مطلوبة';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setFormLoading(true);
    try {
      const payload = { ...formData, hours: parseFloat(formData.hours) };
      await projectTimeAPI.createEntry(payload);
      toast.success(t('timeEntryCreated') || 'تم إنشاء سجل الوقت بنجاح');
      closeModal();
      fetchEntries();
      fetchTimeReport();
    } catch (error) {
      const data = error.response?.data;
      if (data) {
        const fieldErrors = {};
        Object.keys(data).forEach((key) => {
          if (key !== 'message' && key !== 'error') {
            fieldErrors[key] = Array.isArray(data[key]) ? data[key][0] : data[key];
          }
        });
        if (Object.keys(fieldErrors).length > 0) setFormErrors(fieldErrors);
        else toast.error(data.message || data.error || t('operationFailed') || 'فشلت العملية');
      } else {
        toast.error(t('operationFailed') || 'فشلت العملية');
      }
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    setDeleteLoading(true);
    try {
      await projectTimeAPI.deleteEntry(deleteConfirm.id);
      toast.success(t('timeEntryDeleted') || 'تم حذف سجل الوقت');
      setDeleteConfirm(null);
      fetchEntries();
      fetchTimeReport();
    } catch (error) {
      toast.error(error.response?.data?.error || t('failedDeletingTimeEntry') || 'فشل حذف سجل الوقت');
    } finally {
      setDeleteLoading(false);
    }
  };

  const getProjectName = (projectId) => {
    const proj = projects.find((p) => p.id === projectId);
    return proj ? proj.name : (projectId || '-');
  };

  const getEmployeeName = (empId) => {
    const emp = employees.find((e) => e.id === empId);
    return emp ? emp.name : (empId || '-');
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {t('projectTimeTracking') || 'تتبع وقت المشاريع'}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {t('projectTimeTrackingDesc') || 'تسجيل وتتبع ساعات العمل على المشاريع'}
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 bg-riadah-500 dark:bg-riadah-700 hover:bg-riadah-600 dark:hover:bg-riadah-800 text-white font-medium px-4 py-2.5 rounded-lg transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          {t('addTimeEntry') || 'إضافة سجل وقت'}
        </button>
      </div>

      {/* Time report summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-riadah-100 dark:bg-riadah-900/30 flex items-center justify-center">
              <Timer className="w-5 h-5 text-riadah-600 dark:text-accent-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-gray-100" dir="ltr">{totalHours.toFixed(1)}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('totalHoursFiltered') || 'إجمالي الساعات (المفلتر)'}</p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <Clock className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400" dir="ltr">{filteredEntries.length}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('totalEntries') || 'إجمالي السجلات'}</p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-purple-600 dark:text-purple-400" dir="ltr">
                {filteredEntries.length > 0 ? (totalHours / filteredEntries.length).toFixed(1) : 0}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('avgHoursPerEntry') || 'متوسط الساعات لكل سجل'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Time report by project */}
      {timeReport.length > 0 && (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
          <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />
            {t('timeReportByProject') || 'تقرير الوقت حسب المشروع'}
          </h3>
          <div className="space-y-2">
            {timeReport.map((report, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <span className="text-sm text-gray-700 dark:text-gray-300">{report.project_name || report.project}</span>
                <span className="text-sm font-bold text-riadah-600 dark:text-accent-400" dir="ltr">{report.total_hours || report.hours || 0} {t('hours') || 'ساعة'}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-gray-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={handleSearch}
            placeholder={t('searchTimeEntries') || 'بحث في سجلات الوقت...'}
            className="w-full pr-10 pl-4 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 bg-white"
          />
        </div>
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="appearance-none px-4 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 bg-white text-sm"
        >
          <option value="">{t('allProjects') || 'جميع المشاريع'}</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
        <select
          value={employeeFilter}
          onChange={(e) => setEmployeeFilter(e.target.value)}
          className="appearance-none px-4 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 bg-white text-sm"
        >
          <option value="">{t('allEmployees') || 'جميع الموظفين'}</option>
          {employees.map((emp) => (
            <option key={emp.id} value={emp.id}>{emp.name}</option>
          ))}
        </select>
      </div>

      {/* Time entries table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-accent-500" />
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="text-center py-20 text-gray-400 dark:text-gray-500">
            <Clock className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
            <p className="text-lg font-medium">{t('noTimeEntries') || 'لا توجد سجلات وقت'}</p>
            <p className="text-sm mt-1">{searchTerm ? t('noResults') || 'لا توجد نتائج' : (t('createFirstTimeEntry') || 'سجّل أول سجل وقت')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-700">
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('project') || 'المشروع'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('employee') || 'الموظف'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('date') || 'التاريخ'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('hours') || 'الساعات'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('activityType') || 'نوع النشاط'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('description') || 'الوصف'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('actions') || 'الإجراءات'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {filteredEntries.map((entry) => {
                  const actCfg = ACTIVITY_TYPES[entry.activity_type] || ACTIVITY_TYPES.other;
                  return (
                    <tr key={entry.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <FolderKanban className="w-4 h-4 text-riadah-500 dark:text-accent-400" />
                          <span className="font-medium text-gray-900 dark:text-gray-100">
                            {entry.project_name || getProjectName(entry.project)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                          <span className="text-sm text-gray-900 dark:text-gray-100">
                            {entry.employee_name || getEmployeeName(entry.employee)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                        <div className="flex items-center gap-1">
                          <CalendarDays className="w-3.5 h-3.5" />
                          {entry.date || '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm font-bold text-gray-900 dark:text-gray-100" dir="ltr">{entry.hours || 0}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${actCfg.color}`}>
                          {actCfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 max-w-[200px] truncate">{entry.description || '-'}</td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => setDeleteConfirm(entry)}
                          className="p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                          title={t('delete') || 'حذف'}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Time Entry Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 dark:bg-black/70" onClick={closeModal} />
          <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-xl dark:shadow-gray-900/50 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                {t('addTimeEntry') || 'إضافة سجل وقت جديد'}
              </h3>
              <button onClick={closeModal} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors">
                <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('project') || 'المشروع'} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.project}
                    onChange={(e) => setFormData({ ...formData, project: e.target.value })}
                    className={`w-full px-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white ${
                      formErrors.project ? 'border-red-400 bg-red-50 dark:bg-red-900/20' : 'border-gray-300 dark:border-gray-600'
                    }`}
                  >
                    <option value="">{t('selectProject') || 'اختر المشروع'}</option>
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  {formErrors.project && <p className="text-red-500 text-xs mt-1">{formErrors.project}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('employee') || 'الموظف'} <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.employee}
                    onChange={(e) => setFormData({ ...formData, employee: e.target.value })}
                    className={`w-full px-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white ${
                      formErrors.employee ? 'border-red-400 bg-red-50 dark:bg-red-900/20' : 'border-gray-300 dark:border-gray-600'
                    }`}
                  >
                    <option value="">{t('selectEmployee') || 'اختر الموظف'}</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>{emp.name}</option>
                    ))}
                  </select>
                  {formErrors.employee && <p className="text-red-500 text-xs mt-1">{formErrors.employee}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('date') || 'التاريخ'} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className={`w-full px-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white ${
                      formErrors.date ? 'border-red-400 bg-red-50 dark:bg-red-900/20' : 'border-gray-300 dark:border-gray-600'
                    }`}
                  />
                  {formErrors.date && <p className="text-red-500 text-xs mt-1">{formErrors.date}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('hours') || 'الساعات'} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="0.25"
                    max="24"
                    step="0.25"
                    value={formData.hours}
                    onChange={(e) => setFormData({ ...formData, hours: e.target.value })}
                    dir="ltr"
                    className={`w-full px-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 ${
                      formErrors.hours ? 'border-red-400 bg-red-50 dark:bg-red-900/20' : 'border-gray-300 dark:border-gray-600'
                    }`}
                    placeholder="8"
                  />
                  {formErrors.hours && <p className="text-red-500 text-xs mt-1">{formErrors.hours}</p>}
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('activityType') || 'نوع النشاط'}</label>
                <select
                  value={formData.activity_type}
                  onChange={(e) => setFormData({ ...formData, activity_type: e.target.value })}
                  className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                >
                  {Object.entries(ACTIVITY_TYPES).map(([key, val]) => (
                    <option key={key} value={key}>{val.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('description') || 'الوصف'}</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 resize-none"
                  placeholder={t('timeEntryDescriptionPlaceholder') || 'وصف العمل المنجز'}
                />
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={formLoading}
                  className="flex-1 bg-riadah-500 dark:bg-riadah-700 hover:bg-riadah-600 dark:hover:bg-riadah-800 disabled:bg-accent-400 text-white font-medium py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {formLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> {t('saving') || 'جاري الحفظ'}...</>
                  ) : (
                    <><Save className="w-4 h-4" /> {t('createTimeEntry') || 'تسجيل الوقت'}</>
                  )}
                </button>
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-6 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  {t('cancel') || 'إلغاء'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 dark:bg-black/70" onClick={() => setDeleteConfirm(null)} />
          <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-xl dark:shadow-gray-900/50 w-full max-w-sm p-6">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <AlertTriangle className="w-8 h-8 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-2">{t('confirm') || 'تأكيد'}</h3>
              <p className="text-gray-600 dark:text-gray-300 mb-6">
                {t('confirmDeleteTimeEntry') || 'هل أنت متأكد من حذف سجل الوقت هذا'}?
              </p>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleDelete}
                  disabled={deleteLoading}
                  className="flex-1 bg-red-600 dark:bg-red-700 hover:bg-red-700 dark:hover:bg-red-800 disabled:bg-red-400 text-white font-medium py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {deleteLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> {t('deleting') || 'جاري الحذف'}...</>
                  ) : (
                    <><Trash2 className="w-4 h-4" /> {t('delete') || 'حذف'}</>
                  )}
                </button>
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 px-4 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  {t('cancel') || 'إلغاء'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
