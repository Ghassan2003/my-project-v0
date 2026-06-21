/**
 * Project Documents page - manage project documents.
 * Features: list documents, upload document modal, delete document, download link.
 * Supports dark mode and i18n.
 */

import { useState, useEffect, useCallback } from 'react';
import { projectDocumentsAPI, projectsAPI } from '../api';
import { useI18n } from '../i18n/I18nContext';
import {
  FileUp, Plus, Search, Trash2, X, Save, Loader2,
  AlertTriangle, Filter, CalendarDays, FolderKanban,
  Download, File, FileText, Image, Film, Music, Archive,
  Upload,
} from 'lucide-react';
import toast from 'react-hot-toast';

const emptyDocForm = {
  project: '',
  title: '',
  file: null,
  description: '',
};

function getFileIcon(filename) {
  if (!filename) return File;
  const ext = filename.split('.').pop().toLowerCase();
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp'].includes(ext)) return Image;
  if (['mp4', 'avi', 'mov', 'mkv', 'webm'].includes(ext)) return Film;
  if (['mp3', 'wav', 'ogg', 'flac'].includes(ext)) return Music;
  if (['pdf'].includes(ext)) return FileText;
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) return Archive;
  return File;
}

function formatFileSize(bytes) {
  if (!bytes) return '-';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export default function ProjectDocumentsPage() {
  const { t, locale } = useI18n();

  const numLocale = locale === 'ar' ? 'ar-SA' : 'en-US';

  const [documents, setDocuments] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [projectFilter, setProjectFilter] = useState('');

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState(emptyDocForm);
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

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const response = await projectDocumentsAPI.list();
      const data = response.data;
      setDocuments(data.results || (Array.isArray(data) ? data : []));
    } catch {
      toast.error(t('failedLoadingDocuments') || 'فشل تحميل المستندات');
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { fetchDocuments(); }, [fetchDocuments]);

  const handleSearch = (e) => {
    setSearchTerm(e.target.value);
  };

  // Filter documents client-side
  const filteredDocuments = documents.filter((doc) => {
    const matchSearch = !searchTerm ||
      (doc.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (doc.project_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (doc.file_name || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchProject = !projectFilter || doc.project === parseInt(projectFilter);
    return matchSearch && matchProject;
  });

  const openCreateModal = () => {
    setFormData(emptyDocForm);
    setFormErrors({});
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setFormData(emptyDocForm);
    setFormErrors({});
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData({ ...formData, file, title: formData.title || file.name });
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.project) errors.project = t('projectRequired') || 'المشروع مطلوب';
    if (!formData.title.trim()) errors.title = t('documentTitleRequired') || 'عنوان المستند مطلوب';
    if (!formData.file) errors.file = t('fileRequired') || 'الملف مطلوب';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setFormLoading(true);
    try {
      const formPayload = new FormData();
      formPayload.append('project', formData.project);
      formPayload.append('title', formData.title);
      if (formData.description) formPayload.append('description', formData.description);
      if (formData.file) formPayload.append('file', formData.file);
      await projectDocumentsAPI.create(formPayload);
      toast.success(t('documentUploaded') || 'تم رفع المستند بنجاح');
      closeModal();
      fetchDocuments();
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
      await projectDocumentsAPI.delete(deleteConfirm.id);
      toast.success(t('documentDeleted') || 'تم حذف المستند');
      setDeleteConfirm(null);
      fetchDocuments();
    } catch (error) {
      toast.error(error.response?.data?.error || t('failedDeletingDocument') || 'فشل حذف المستند');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleDownload = (doc) => {
    // Download via the file URL if available
    if (doc.file) {
      const link = document.createElement('a');
      link.href = doc.file;
      link.download = doc.file_name || doc.title || 'document';
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      toast.error(t('fileNotAvailable') || 'الملف غير متاح');
    }
  };

  const getProjectName = (projectId) => {
    const proj = projects.find((p) => p.id === projectId);
    return proj ? proj.name : (projectId || '-');
  };

  // Summary
  const totalSize = documents.reduce((sum, d) => sum + (d.file_size || 0), 0);

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {t('manageProjectDocuments') || 'إدارة مستندات المشاريع'}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {t('manageProjectDocumentsDesc') || 'رفع وإدارة مستندات المشاريع والملفات'}
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 bg-riadah-500 dark:bg-riadah-700 hover:bg-riadah-600 dark:hover:bg-riadah-800 text-white font-medium px-4 py-2.5 rounded-lg transition-colors shadow-sm"
        >
          <Upload className="w-4 h-4" />
          {t('uploadDocument') || 'رفع مستند'}
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-riadah-100 dark:bg-riadah-900/30 flex items-center justify-center">
              <FileUp className="w-5 h-5 text-riadah-600 dark:text-accent-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-gray-100" dir="ltr">{documents.length}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('totalDocuments') || 'إجمالي المستندات'}</p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <FolderKanban className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400" dir="ltr">
                {new Set(documents.map((d) => d.project)).size}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('projectsWithDocs') || 'مشاريع بها مستندات'}</p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
              <Archive className="w-5 h-5 text-purple-600 dark:text-purple-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-purple-600 dark:text-purple-400">{formatFileSize(totalSize)}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('totalStorage') || 'إجمالي التخزين'}</p>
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
            placeholder={t('searchDocuments') || 'بحث في المستندات...'}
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
      </div>

      {/* Documents table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-accent-500" />
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="text-center py-20 text-gray-400 dark:text-gray-500">
            <FileUp className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
            <p className="text-lg font-medium">{t('noDocuments') || 'لا توجد مستندات'}</p>
            <p className="text-sm mt-1">{searchTerm ? t('noResults') || 'لا توجد نتائج' : (t('uploadFirstDocument') || 'ارفع أول مستند')}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-700">
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('project') || 'المشروع'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('title') || 'العنوان'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('file') || 'الملف'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('uploadedBy') || 'رفع بواسطة'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('uploadedAt') || 'تاريخ الرفع'}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('actions') || 'الإجراءات'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {filteredDocuments.map((doc) => {
                  const FileIcon = getFileIcon(doc.file_name || doc.file);
                  return (
                    <tr key={doc.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <FolderKanban className="w-4 h-4 text-riadah-500 dark:text-accent-400" />
                          <span className="font-medium text-gray-900 dark:text-gray-100">
                            {doc.project_name || getProjectName(doc.project)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-medium text-gray-900 dark:text-gray-100">{doc.title}</span>
                        {doc.description && (
                          <p className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-[200px] mt-0.5">{doc.description}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <FileIcon className="w-4 h-4 text-gray-400 dark:text-gray-500 flex-shrink-0" />
                          <div>
                            <p className="text-sm text-gray-700 dark:text-gray-300 truncate max-w-[150px]">{doc.file_name || (t('file') || 'ملف')}</p>
                            <p className="text-xs text-gray-400 dark:text-gray-500">{formatFileSize(doc.file_size)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{doc.uploaded_by_name || doc.uploaded_by || '-'}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                        <div className="flex items-center gap-1">
                          <CalendarDays className="w-3.5 h-3.5" />
                          {doc.uploaded_at || doc.created_at || '-'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleDownload(doc)}
                            className="p-1.5 text-riadah-600 dark:text-accent-400 hover:bg-riadah-50 dark:hover:bg-riadah-900/20 rounded-lg transition-colors"
                            title={t('download') || 'تنزيل'}
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteConfirm(doc)}
                            className="p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                            title={t('delete') || 'حذف'}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upload Document Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 dark:bg-black/70" onClick={closeModal} />
          <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-xl dark:shadow-gray-900/50 w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                {t('uploadDocument') || 'رفع مستند جديد'}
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
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('title') || 'العنوان'} <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className={`w-full px-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 ${
                    formErrors.title ? 'border-red-400 bg-red-50 dark:bg-red-900/20' : 'border-gray-300 dark:border-gray-600'
                  }`}
                  placeholder={t('documentTitlePlaceholder') || 'عنوان المستند'}
                />
                {formErrors.title && <p className="text-red-500 text-xs mt-1">{formErrors.title}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('file') || 'الملف'} <span className="text-red-500">*</span>
                </label>
                <div className={`border-2 border-dashed rounded-lg p-6 text-center transition-colors ${
                  formErrors.file ? 'border-red-400 bg-red-50 dark:bg-red-900/20' : 'border-gray-300 dark:border-gray-600 hover:border-riadah-400 dark:hover:border-accent-500'
                }`}>
                  {formData.file ? (
                    <div className="flex items-center justify-center gap-3">
                      <File className="w-8 h-8 text-riadah-500 dark:text-accent-400" />
                      <div className="text-right">
                        <p className="text-sm font-medium text-gray-900 dark:text-gray-100">{formData.file.name}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{formatFileSize(formData.file.size)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, file: null })}
                        className="p-1 text-gray-400 hover:text-red-500 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <Upload className="w-10 h-10 mx-auto mb-2 text-gray-400 dark:text-gray-500" />
                      <p className="text-sm text-gray-600 dark:text-gray-300">{t('dragDropOrClick') || 'اسحب الملف أو انقر للاختيار'}</p>
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">{t('supportedFormats') || 'PDF, Word, Excel, Images, etc.'}</p>
                    </div>
                  )}
                  <input
                    type="file"
                    onChange={handleFileChange}
                    className="hidden"
                    id="file-upload"
                  />
                  {!formData.file && (
                    <label htmlFor="file-upload" className="mt-3 inline-block cursor-pointer">
                      <span className="text-sm font-medium text-riadah-600 dark:text-accent-400 hover:text-riadah-700 dark:hover:text-accent-300">
                        {t('chooseFile') || 'اختر ملف'}
                      </span>
                    </label>
                  )}
                </div>
                {formErrors.file && <p className="text-red-500 text-xs mt-1">{formErrors.file}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('description') || 'الوصف'}</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 resize-none"
                  placeholder={t('documentDescriptionPlaceholder') || 'وصف المستند'}
                />
              </div>
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={formLoading}
                  className="flex-1 bg-riadah-500 dark:bg-riadah-700 hover:bg-riadah-600 dark:hover:bg-riadah-800 disabled:bg-accent-400 text-white font-medium py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {formLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> {t('uploading') || 'جاري الرفع'}...</>
                  ) : (
                    <><Upload className="w-4 h-4" /> {t('uploadDocument') || 'رفع المستند'}</>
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
                {t('confirmDeleteDocument') || 'هل أنت متأكد من حذف المستند'} <span className="font-semibold text-gray-900 dark:text-gray-100"> "{deleteConfirm.title}"</span>?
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
