/**
 * Purchase Requisitions page - manage internal purchase requests.
 * Features: list requisitions, create requisition modal (with line items),
 * view detail, approve/reject, convert to PO, delete draft.
 * Status workflow: draft → pending_approval → approved → (converted) / rejected / cancelled
 * Supports dark mode and i18n.
 */

import { useState, useEffect, useCallback } from 'react';
import { purchaseRequisitionsAPI } from '../api';
import { useI18n } from '../i18n/I18nContext';
import {
  ClipboardList, Plus, Search, Trash2, X, Save, Loader2,
  AlertTriangle, Filter, CalendarDays, Eye, Check, XCircle,
  ArrowRightLeft, ShoppingCart, User, FileText, Package,
  ChevronLeft, ChevronRight,
} from 'lucide-react';
import toast from 'react-hot-toast';

const emptyItem = { description: '', quantity: 1, unit_price: 0, unit: '' };

const emptyReqForm = {
  notes: '',
  items: [{ ...emptyItem }],
};

export default function PurchaseRequisitionsPage() {
  const { t, locale } = useI18n();

  const STATUS_CONFIG = {
    draft:             { label: t('draft'),             color: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300' },
    pending_approval: { label: t('purreq_pending_approval'), color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300' },
    approved:         { label: t('approved'),         color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' },
    rejected:         { label: t('rejected'),         color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
    cancelled:         { label: t('cancelled'),        color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300' },
    converted:         { label: t('purreq_converted'), color: 'bg-riadah-100 text-riadah-700 dark:bg-riadah-900/30 dark:text-accent-300' },
  };

  const numLocale = locale === 'ar' ? 'ar-SA' : 'en-US';

  const [requisitions, setRequisitions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;

  // Create modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState(emptyReqForm);
  const [formErrors, setFormErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);

  // Detail modal
  const [detailReq, setDetailReq] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Delete confirmation
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Action loading
  const [actionLoading, setActionLoading] = useState(null);

  const fetchRequisitions = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = {
        search: searchTerm || undefined,
        status: statusFilter || undefined,
        page,
        page_size: pageSize,
      };
      const response = await purchaseRequisitionsAPI.list(params);
      const data = response.data;
      setRequisitions(data.results || (Array.isArray(data) ? data : []));
      setTotalCount(data.count || 0);
      setCurrentPage(page);
    } catch {
      toast.error(t('purreq_err_load'));
    } finally {
      setLoading(false);
    }
  }, [searchTerm, statusFilter, t]);

  useEffect(() => { fetchRequisitions(); }, [fetchRequisitions]);

  const handleSearch = (e) => {
    setSearchTerm(e.target.value);
    setCurrentPage(1);
    fetchRequisitions(1);
  };

  // Filter client-side also for robustness
  const filteredRequisitions = requisitions.filter((req) => {
    const matchSearch = !searchTerm ||
      (req.requisition_number || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (req.requested_by_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (req.notes || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = !statusFilter || req.status === statusFilter;
    return matchSearch && matchStatus;
  });

  // Summary
  const draftCount = requisitions.filter((r) => r.status === 'draft').length;
  const pendingCount = requisitions.filter((r) => r.status === 'pending_approval').length;
  const approvedCount = requisitions.filter((r) => r.status === 'approved').length;

  // Line items management
  const addItem = () => {
    setFormData({ ...formData, items: [...formData.items, { ...emptyItem }] });
  };

  const updateItem = (index, field, value) => {
    const newItems = [...formData.items];
    newItems[index] = { ...newItems[index], [field]: value };
    setFormData({ ...formData, items: newItems });
  };

  const removeItem = (index) => {
    if (formData.items.length <= 1) return;
    setFormData({ ...formData, items: formData.items.filter((_, i) => i !== index) });
  };

  const totalRequisitionAmount = formData.items.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0);

  const openCreateModal = () => {
    setFormData(emptyReqForm);
    setFormErrors({});
    setShowCreateModal(true);
  };

  const closeCreateModal = () => {
    setShowCreateModal(false);
    setFormData(emptyReqForm);
    setFormErrors({});
  };

  const validateForm = () => {
    const errors = {};
    const hasValidItem = formData.items.some((item) => item.description.trim() && item.quantity > 0);
    if (!hasValidItem) errors.items = t('purreq_err_at_least_one');
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setFormLoading(true);
    try {
      const payload = {
        notes: formData.notes,
        items: formData.items.filter((item) => item.description.trim()).map((item) => ({
          description: item.description,
          quantity: parseFloat(item.quantity),
          unit_price: parseFloat(item.unit_price) || 0,
          unit: item.unit || '',
        })),
      };
      await purchaseRequisitionsAPI.create(payload);
      toast.success(t('purreq_ok_created'));
      closeCreateModal();
      fetchRequisitions();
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
        else toast.error(data.message || data.error || t('operationFailed'));
      } else {
        toast.error(t('operationFailed'));
      }
    } finally {
      setFormLoading(false);
    }
  };

  // View detail
  const handleViewDetail = async (req) => {
    setDetailReq(null);
    setDetailLoading(true);
    try {
      const response = await purchaseRequisitionsAPI.get(req.id);
      setDetailReq(response.data);
    } catch {
      setDetailReq(req);
    } finally {
      setDetailLoading(false);
    }
  };

  // Approve
  const handleApprove = async (req) => {
    setActionLoading(req.id);
    try {
      await purchaseRequisitionsAPI.approve(req.id, { action: 'approve' });
      toast.success(t('purreq_ok_approved'));
      fetchRequisitions();
      if (detailReq && detailReq.id === req.id) handleViewDetail(req);
    } catch (error) {
      toast.error(error.response?.data?.error || t('purreq_err_approve'));
    } finally {
      setActionLoading(null);
    }
  };

  // Reject
  const handleReject = async (req) => {
    setActionLoading(req.id);
    try {
      await purchaseRequisitionsAPI.approve(req.id, { action: 'reject' });
      toast.success(t('purreq_ok_rejected'));
      fetchRequisitions();
      if (detailReq && detailReq.id === req.id) {
        setDetailReq(null);
      }
    } catch (error) {
      toast.error(error.response?.data?.error || t('purreq_err_reject'));
    } finally {
      setActionLoading(null);
    }
  };

  // Convert to PO
  const handleConvert = async (req) => {
    setActionLoading(req.id);
    try {
      await purchaseRequisitionsAPI.convert(req.id, {});
      toast.success(t('purreq_ok_converted'));
      fetchRequisitions();
    } catch (error) {
      toast.error(error.response?.data?.error || t('purreq_err_convert'));
    } finally {
      setActionLoading(null);
    }
  };

  // Delete
  const handleDelete = async () => {
    if (!deleteConfirm) return;
    setDeleteLoading(true);
    try {
      await purchaseRequisitionsAPI.delete(deleteConfirm.id);
      toast.success(t('purreq_ok_deleted'));
      setDeleteConfirm(null);
      fetchRequisitions();
    } catch (error) {
      toast.error(error.response?.data?.error || t('purreq_err_delete'));
    } finally {
      setDeleteLoading(false);
    }
  };

  const formatAmount = (val) => Number(val || 0).toLocaleString(numLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            {t('purreq_title')}
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {t('purreq_desc')}
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="flex items-center gap-2 bg-riadah-500 dark:bg-riadah-700 hover:bg-riadah-600 dark:hover:bg-riadah-800 text-white font-medium px-4 py-2.5 rounded-lg transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          {t('purreq_add_new')}
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
              <ClipboardList className="w-5 h-5 text-gray-600 dark:text-gray-300" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-gray-100" dir="ltr">{draftCount}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('draft')}</p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
              <FileText className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400" dir="ltr">{pendingCount}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('purreq_pending_approval')}</p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-100 dark:border-gray-700 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <Check className="w-5 h-5 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400" dir="ltr">{approvedCount}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('approved')}</p>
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
            placeholder={t('purreq_search_ph')}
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
            <option value="">{t('allStatuses')}</option>
            {Object.entries(STATUS_CONFIG).map(([key, val]) => (
              <option key={key} value={key}>{val.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Requisitions table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-accent-500" />
          </div>
        ) : filteredRequisitions.length === 0 ? (
          <div className="text-center py-20 text-gray-400 dark:text-gray-500">
            <ClipboardList className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
            <p className="text-lg font-medium">{t('purreq_no_data')}</p>
            <p className="text-sm mt-1">{searchTerm ? t('noResults') : (t('purreq_create_first'))}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-700">
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('requisitionNumber')}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('requestedBy')}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('status')}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('date')}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('purreq_items_count')}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('notes')}</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {filteredRequisitions.map((req) => {
                  const statusCfg = STATUS_CONFIG[req.status] || STATUS_CONFIG.draft;
                  const itemCount = req.items_count || (req.items ? req.items.length : 0);
                  return (
                    <tr key={req.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                      <td className="px-4 py-3">
                        <span className="font-mono text-sm font-semibold text-riadah-700 dark:text-accent-400 bg-riadah-50 dark:bg-riadah-900/20 px-2 py-1 rounded">
                          {req.requisition_number}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                          <span className="text-sm font-medium text-gray-900 dark:text-gray-100">
                            {req.requested_by_name || req.requested_by || '-'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${statusCfg.color}`}>
                          {statusCfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{req.date || req.created_at || '-'}</td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300" dir="ltr">{itemCount}</td>
                      <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 max-w-[150px] truncate">{req.notes || '-'}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 flex-wrap">
                          <button
                            onClick={() => handleViewDetail(req)}
                            disabled={detailLoading}
                            className="p-1.5 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                            title={t('view')}
                          >
                            {detailLoading && detailReq?.id === req.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
                          </button>

                          {/* Approve (only for pending_approval) */}
                          {req.status === 'pending_approval' && (
                            <button
                              onClick={() => handleApprove(req)}
                              disabled={actionLoading === req.id}
                              className="p-1.5 text-green-600 hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-900/20 rounded-lg transition-colors"
                              title={t('purreq_approve')}
                            >
                              {actionLoading === req.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                            </button>
                          )}

                          {/* Reject (only for pending_approval) */}
                          {req.status === 'pending_approval' && (
                            <button
                              onClick={() => handleReject(req)}
                              disabled={actionLoading === req.id}
                              className="p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                              title={t('purreq_reject')}
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          )}

                          {/* Convert to PO (only for approved) */}
                          {req.status === 'approved' && (
                            <button
                              onClick={() => handleConvert(req)}
                              disabled={actionLoading === req.id}
                              className="p-1.5 text-riadah-600 dark:text-accent-400 hover:bg-riadah-50 dark:hover:bg-riadah-900/20 rounded-lg transition-colors"
                              title={t('convertToPO')}
                            >
                              {actionLoading === req.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRightLeft className="w-4 h-4" />}
                            </button>
                          )}

                          {/* Delete (only for draft) */}
                          {req.status === 'draft' && (
                            <button
                              onClick={() => setDeleteConfirm(req)}
                              className="p-1.5 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                              title={t('delete')}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {totalCount > pageSize && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">{t('showing')} {((currentPage - 1) * pageSize) + 1} - {Math.min(currentPage * pageSize, totalCount)} {t('of')} {totalCount}</p>
            <div className="flex items-center gap-2">
              <button onClick={() => fetchRequisitions(currentPage - 1)} disabled={currentPage <= 1} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
              <span className="px-3 py-1 text-sm font-medium text-accent-500 dark:text-accent-400 bg-riadah-50 dark:bg-riadah-900/30 rounded-lg">{currentPage} / {Math.ceil(totalCount / pageSize)}</span>
              <button onClick={() => fetchRequisitions(currentPage + 1)} disabled={currentPage >= Math.ceil(totalCount / pageSize)} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {detailReq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 dark:bg-black/70" onClick={() => setDetailReq(null)} />
          <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-xl dark:shadow-gray-900/50 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                {t('purreq_details')}
              </h3>
              <button onClick={() => setDetailReq(null)} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors">
                <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              {/* Header info */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{t('requisitionNumber')}</p>
                  <p className="font-mono font-bold text-riadah-700 dark:text-accent-400">{detailReq.requisition_number}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{t('requestedBy')}</p>
                  <p className="font-medium text-gray-900 dark:text-gray-100">{detailReq.requested_by_name || detailReq.requested_by || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{t('status')}</p>
                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_CONFIG[detailReq.status]?.color || ''}`}>
                    {STATUS_CONFIG[detailReq.status]?.label || detailReq.status}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{t('date')}</p>
                  <p className="text-gray-900 dark:text-gray-100">{detailReq.date || detailReq.created_at || '-'}</p>
                </div>
              </div>

              {detailReq.notes && (
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">{t('notes')}</p>
                  <p className="text-sm text-gray-700 dark:text-gray-300 mt-1">{detailReq.notes}</p>
                </div>
              )}

              {/* Items table */}
              <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-800/70">
                      <th className="text-right px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400">#</th>
                      <th className="text-right px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400">{t('description')}</th>
                      <th className="text-right px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400">{t('quantity')}</th>
                      <th className="text-right px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400">{t('unitPrice')}</th>
                      <th className="text-right px-3 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400">{t('total')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                    {(detailReq.items || []).map((item, idx) => (
                      <tr key={idx} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                        <td className="px-3 py-2 text-sm text-gray-500 dark:text-gray-400" dir="ltr">{idx + 1}</td>
                        <td className="px-3 py-2 text-sm text-gray-900 dark:text-gray-100">{item.description}</td>
                        <td className="px-3 py-2 text-sm text-gray-600 dark:text-gray-300" dir="ltr">{item.quantity} {item.unit || ''}</td>
                        <td className="px-3 py-2 text-sm text-gray-600 dark:text-gray-300" dir="ltr">{formatAmount(item.unit_price)}</td>
                        <td className="px-3 py-2 text-sm font-bold text-gray-900 dark:text-gray-100" dir="ltr">{formatAmount(item.quantity * item.unit_price)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {(detailReq.items || []).length > 0 && (
                  <div className="px-3 py-2 bg-gray-50 dark:bg-gray-800/70 flex justify-end">
                    <span className="text-sm font-bold text-gray-900 dark:text-gray-100">
                      {t('total')}: <span className="text-riadah-600 dark:text-accent-400" dir="ltr">
                        {formatAmount(detailReq.items.reduce((s, i) => s + (i.quantity * i.unit_price), 0))} {t('currency')}
                      </span>
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Requisition Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50 dark:bg-black/70" onClick={closeCreateModal} />
          <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-xl dark:shadow-gray-900/50 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                {t('purreq_add_new')}
              </h3>
              <button onClick={closeCreateModal} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors">
                <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('notes')}</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={2}
                  className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 resize-none"
                  placeholder={t('purreq_notes_ph')}
                />
              </div>

              {/* Line items */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    {t('purreq_line_items')} <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={addItem}
                    className="flex items-center gap-1 text-sm font-medium text-riadah-600 dark:text-accent-400 hover:text-riadah-700 dark:hover:text-accent-300"
                  >
                    <Plus className="w-4 h-4" /> {t('addItem')}
                  </button>
                </div>
                {formErrors.items && <p className="text-red-500 text-xs mb-2">{formErrors.items}</p>}
                <div className="space-y-3">
                  {formData.items.map((item, index) => (
                    <div key={index} className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3 border border-gray-200 dark:border-gray-600">
                      <div className="flex items-start gap-2">
                        <span className="text-xs text-gray-400 dark:text-gray-500 mt-2 flex-shrink-0" dir="ltr">#{index + 1}</span>
                        <div className="flex-1 space-y-2">
                          <input
                            type="text"
                            value={item.description}
                            onChange={(e) => updateItem(index, 'description', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                            placeholder={t('purreq_item_desc_ph')}
                          />
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('quantity')}</label>
                              <input
                                type="number"
                                min="1"
                                value={item.quantity}
                                onChange={(e) => updateItem(index, 'quantity', e.target.value)}
                                dir="ltr"
                                className="w-full px-3 py-1.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                              />
                            </div>
                            <div>
                              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('unitPrice')}</label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={item.unit_price}
                                onChange={(e) => updateItem(index, 'unit_price', e.target.value)}
                                dir="ltr"
                                className="w-full px-3 py-1.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                              />
                            </div>
                            <div>
                              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('unit')}</label>
                              <input
                                type="text"
                                value={item.unit}
                                onChange={(e) => updateItem(index, 'unit', e.target.value)}
                                className="w-full px-3 py-1.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-accent-500 focus:border-accent-500"
                                placeholder={t('unit')}
                              />
                            </div>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-400 dark:text-gray-500">
                              {t('purreq_line_total')}: <span className="font-bold" dir="ltr">{formatAmount(item.quantity * item.unit_price)} {t('currency')}</span>
                            </span>
                            {formData.items.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeItem(index)}
                                className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1"
                              >
                                <Trash2 className="w-3 h-3" /> {t('purreq_remove')}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Total */}
              <div className="border-t border-gray-200 dark:border-gray-700 pt-3 flex justify-end">
                <span className="text-base font-bold text-gray-900 dark:text-gray-100">
                  {t('grandTotal')}: <span className="text-riadah-600 dark:text-accent-400" dir="ltr">{formatAmount(totalRequisitionAmount)} {t('currency')}</span>
                </span>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={formLoading}
                  className="flex-1 bg-riadah-500 dark:bg-riadah-700 hover:bg-riadah-600 dark:hover:bg-riadah-800 disabled:bg-accent-400 text-white font-medium py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {formLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> {t('saving')}...</>
                  ) : (
                    <><Save className="w-4 h-4" /> {t('purreq_create')}</>
                  )}
                </button>
                <button
                  type="button"
                  onClick={closeCreateModal}
                  className="px-6 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  {t('cancel')}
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
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-2">{t('confirm')}</h3>
              <p className="text-gray-600 dark:text-gray-300 mb-6">
                {t('purreq_confirm_delete')} <span className="font-semibold text-gray-900 dark:text-gray-100"> "{deleteConfirm.requisition_number}"</span>?
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                {t('purreq_only_drafts')}
              </p>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleDelete}
                  disabled={deleteLoading}
                  className="flex-1 bg-red-600 dark:bg-red-700 hover:bg-red-700 dark:hover:bg-red-800 disabled:bg-red-400 text-white font-medium py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {deleteLoading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> {t('deleting')}...</>
                  ) : (
                    <><Trash2 className="w-4 h-4" /> {t('delete')}</>
                  )}
                </button>
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="flex-1 px-4 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  {t('cancel')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
