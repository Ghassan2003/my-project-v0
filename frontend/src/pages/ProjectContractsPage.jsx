/**
 * Project Contracts page - manage project contracts.
 * Features: list contracts, create contract modal, delete contract.
 * Supports dark mode and i18n.
 */

import { useState, useEffect, useCallback } from 'react';
import { projectContractsAPI, projectsAPI } from '../api';
import { useI18n } from '../i18n/I18nContext';
import {
  FileText, Plus, Search, Trash2, X, Save, Loader2,
  AlertTriangle, Filter, CalendarDays, FolderKanban,
  DollarSign, Building2, User,
} from 'lucide-react';
import toast from 'react-hot-toast';

const emptyContractForm = {
  project: '',
  contract_number: '',
  client: '',
  value: '',
  start_date: '',
  end_date: '',
  status: 'draft',
  description: '',
};

export default function ProjectContractsPage() {
  const { t, locale } = useI18n();

  const STATUS_CONFIG = {
    draft:       { label: t('draft') || 'مسودة',        color: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300' },
    active:      { label: t('active') || 'نشط',         color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' },
    expired:     { label: t('expired') || 'منتهي الصلاحية', color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
    terminated:  { label: t('terminated') || 'ملغاة',   color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' },
    under_review:{ label: t('underReview') || 'قيد المراجعة', color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300' },
  };

  const numLocale = locale === 'ar' ? 'ar-SA' : 'en-US';

  const [contracts, setContracts] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(emptyContractForm);
  const [formErrors, setFormErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);

  // Delete confirmation
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Fetch projects for dropdown
  useEffect(() => {
    const fetchProjectsList = async () => {
      try {
        const response = await projectsAPI.list({ page_size: 200 });
        setProjects(response.data.results || (Array.isArray(response.data) ? response.data : []));
      } catch { /* silent */ }
    };
    fetchProjectsList();
  }, []);

  const fetchContracts = useCallback(async () => {
    setLoading(true);
    try {
      const response = await projectContractsAPI.list();
      const data = response.data;
      setContracts(data.results || (Array.isArray(data) ? data : []));
    } catch {
      toast.error(t('failedLoadingContracts') || 'فشل تحميل العقود');
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { fetchContracts(); }, [fetchContracts]);

  const handleSearch = (e) => {
    setSearchTerm(e.target.value);
  };

  // Filter contracts client-side
  const filteredContracts = contracts.filter((contract) => {
    const matchSearch = !searchTerm ||
      (contract.contract_number || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (contract.client || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (contract.project_name || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = !statusFilter || contract.status === statusFilter;
    const matchProject = !projectFilter || contract.project === parseInt(projectFilter);
    return matchSearch && matchStatus && matchProject;
  });

  // Summary
  const totalValue = filteredContracts.reduce((sum, c) => sum + (c.value || 0), 0);

  const openCreateModal = () => {
    setFormData(emptyContractForm);
    setFormErrors({});
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setFormData(emptyContractForm);
    setFormErrors({});
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.project) errors.project = t('projectRequired') || 'المشروع مطلوب';
    if (!formData.contract_number.trim()) errors.contract_number = t('contractNumberRequired') || 'رقم العقد مطلوب';
    if (!formData.client.trim()) errors.client = t('clientRequired') || 'العميل مطلوب';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setFormLoading(true);
    try {
      const payload = { ...formData };
      if (payload.value) payload.value = parseFloat(payload.value);
      await projectContractsAPI.create(payload);
      toast.success(t('contractCreated') || 'تم إنشاء العقد بنجاح');
      closeModal();
      fetchContracts();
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
      await projectContractsAPI.delete(deleteConfirm.id);
      toast.success(t('contractDeleted') || 'تم حذف العقد');
      setDeleteConfirm(null);
      fetchContracts();
    } catch (error) {
      toast.error(error.response?.data?.error || t('failedDeletingContract') || 'فشل حذف العقد');
    } finally {
      setDeleteLoading(false);
    }
  };

  const getProjectName = (projectId) => {
    const proj = projects.find((p) => p.id === projectId);
    return proj ? proj.name : (projectId || '-');
  };

  const formatAmount = (val) => Number(val || 0).toLocaleString(numLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {t('manageProjectContracts') || 'إدارة عقود المشاريع'}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {t('manageProjectContractsDesc') || 'إدارة عقود المشاريع والاتفاقيات مع العملاء'}
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 bg-riadah-500 dark:bg-riadah-700 hover:bg-riadah-600 dark:hover:bg-riadah-800 text-white font-medium px-4 py-2.5 rounded-lg transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          {t('addNewContract') || 'إضافة عقد'}
        </button>
      </div>

      {/* Summary card */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-riadah-100 dark:bg-riadah-900/30 flex items-center justify-center">
              <FileText className="w-5 h-5 text-riadah-600 dark:text-accent-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-gray-100" dir="ltr">{filteredContracts.length}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('totalContracts') || 'إجمالي العقود'}</p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400" dir="ltr">{formatAmount(totalValue)}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('totalValue') || 'إجمالي القيمة'}</p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-purple-600 dark:text-purple-400" dir="ltr">
                {new Set(filteredContracts.map(c => c.client)).size}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('uniqueClients') || 'عملاء فريدون'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-gray-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={handleSearch}
            placeholder={t('searchContracts') || 'بحث في العقود...'}
            className="w-full pr-10 pl-4 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 bg-white"
          />
        </div>
        <div className="relative">
          <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="appearance-none pr-9 pl-4 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 bg-white text-sm"
          >
            <option value="">{t('allStatuses') || 'جميع الحالات'}</option>
            {Object.entries(STATUS_CONFIG).map(([key, val]) => (
              <option key={key} value={key}>{val.label}</option>
            ))}
          </select>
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
      </div>

      {/* Contracts table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-accent-500" />
          </div>
        ) : filteredContracts.length === 0 ? (
          <div className="text-center py-20 text-gray-400 dark:text-gray-500">
            <FileText className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
            <p className="text-lg font-medium">{t('noContracts') || 'لا توجد عقود'}</p>
            <p className="text-sm mt-1">{searchTerm ? t('noResults') || 'لا توجد نتائج' : (t('createFirstContract') || 'أنشئ أول عقد')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-700">
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('project') || 'المشروع'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('contractNumber') || 'رقم العقد'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('client') || 'العميل'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('value') || 'القيمة'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('startDate') || 'تاريخ البداية'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('endDate') || 'تاريخ النهاية'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('status') || 'الحالة'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('actions') || 'الإجراءات'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {filteredContracts.map((contract) => {
                  const statusCfg = STATUS_CONFIG[contract.status] || STATUS_CONFIG.draft;
                  return (
                    <tr key={contract.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <FolderKanban className="w-4 h-4 text-riadah-500 dark:text-accent-400" />
                          <span className="font-medium text-gray-900 dark:text-gray-100">
                            {contract.project_name || getProjectName(contract.project)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-sm font-semibold text-riadah-700 dark:text-accent-400 bg-riadah-50 dark:bg-riadah-900/20 px-2 py-1 rounded">
                          {contract.contract_number}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                          <span className="text-sm font-medium text-gray-900 dark:text-gray-100">{contract.client}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm font-bold text-green-600 dark:text-green-400" dir="ltr">
                        {formatAmount(contract.value)} {t('currency') || 'ر.س'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{contract.start_date || '-'}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{contract.end_date || '-'}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${statusCfg.color}`}>
                          {statusCfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => setDeleteConfirm(contract)}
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

      {/* Create Contract Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 dark:bg-black/70" onClick={closeModal} />
          <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-xl dark:shadow-gray-900/50 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                {t('addNewContract') || 'إضافة عقد جديد'}
              </h3>
              <button onClick={closeModal} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors">
                <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('contractNumber') || 'رقم العقد'} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.contract_number}
                    onChange={(e) => setFormData({ ...formData, contract_number: e.target.value })}
                    className={`w-full px-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 ${
                      formErrors.contract_number ? 'border-red-400 bg-red-50 dark:bg-red-900/20' : 'border-gray-300 dark:border-gray-600'
                    }`}
                    placeholder={t('contractNumberPlaceholder') || 'CONTRACT-001'}
                  />
                  {formErrors.contract_number && <p className="text-red-500 text-xs mt-1">{formErrors.contract_number}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    {t('client') || 'العميل'} <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.client}
                    onChange={(e) => setFormData({ ...formData, client: e.target.value })}
                    className={`w-full px-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 ${
                      formErrors.client ? 'border-red-400 bg-red-50 dark:bg-red-900/20' : 'border-gray-300 dark:border-gray-600'
                    }`}
                    placeholder={t('clientNamePlaceholder') || 'اسم العميل'}
                  />
                  {formErrors.client && <p className="text-red-500 text-xs mt-1">{formErrors.client}</p>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('value') || 'القيمة'} ({t('currency') || 'ر.س'})</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.value}
                    onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                    dir="ltr"
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                    placeholder="0.00"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('contractStatus') || 'حالة العقد'}</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                  >
                    {Object.entries(STATUS_CONFIG).map(([key, val]) => (
                      <option key={key} value={key}>{val.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('startDate') || 'تاريخ البداية'}</label>
                  <input
                    type="date"
                    value={formData.start_date}
                    onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('endDate') || 'تاريخ النهاية'}</label>
                  <input
                    type="date"
                    value={formData.end_date}
                    onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                    className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('description') || 'الوصف'}</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 resize-none"
                  placeholder={t('contractDescriptionPlaceholder') || 'وصف العقد'}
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
                    <><Save className="w-4 h-4" /> {t('createContract') || 'إنشاء عقد'}</>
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
                {t('confirmDeleteContract') || 'هل أنت متأكد من حذف العقد'} <span className="font-semibold text-gray-900 dark:text-gray-100"> "{deleteConfirm.contract_number}"</span>?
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
