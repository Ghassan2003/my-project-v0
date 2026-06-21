/**
 * Sales Returns management page.
 * Lists returns with status filtering, create modal, and action processing.
 * Arabic RTL interface with dark mode support.
 */

import { useState, useEffect, useCallback } from 'react';
import { returnsAPI, ordersAPI, customersAPI } from '../api';
import {
  RotateCcw, Plus, Search, Filter, X, Save, Loader2,
  ChevronLeft, ChevronRight, CheckCircle, XCircle,
  Ban, Play, ShoppingCart, AlertTriangle, FileText,
} from 'lucide-react';
import toast from 'react-hot-toast';

/* ── Constants ─────────────────────────────────────────────── */

const STATUS_CONFIG = {
  requested:  { label: 'مطلوب',    color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300' },
  approved:   { label: 'موافق عليه', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
  processed:  { label: 'تم المعالجة', color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' },
  rejected:   { label: 'مرفوض',    color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
  cancelled:  { label: 'ملغي',     color: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300' },
};

const STATUS_TRANSITIONS = {
  requested:  ['approve', 'reject', 'cancel'],
  approved:   ['process', 'reject', 'cancel'],
  processed:  [],
  rejected:   [],
  cancelled:  [],
};

const ACTION_LABELS = {
  approve: { label: 'موافقة',  icon: CheckCircle, color: 'text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20' },
  process: { label: 'معالجة',  icon: Play,       color: 'text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20' },
  reject:  { label: 'رفض',    icon: XCircle,    color: 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20' },
  cancel:  { label: 'إلغاء',   icon: Ban,        color: 'text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700' },
};

const REASON_OPTIONS = [
  { value: 'defective',        label: 'منتج معيب' },
  { value: 'wrong_item',       label: 'منتج خاطئ' },
  { value: 'damaged',          label: 'منتج تالف' },
  { value: 'not_as_described', label: 'لا يطابق الوصف' },
  { value: 'customer_changed', label: 'تغيير رأي العميل' },
  { value: 'over_delivery',    label: 'تسليم زائد' },
  { value: 'expired',         label: 'منتج منتهي الصلاحية' },
  { value: 'other',            label: 'أخرى' },
];

const REFUND_METHOD_OPTIONS = [
  { value: 'cash',           label: 'نقدي' },
  { value: 'bank_transfer',  label: 'تحويل بنكي' },
  { value: 'credit_note',    label: 'إشعار دائن' },
  { value: 'replacement',    label: 'استبدال' },
  { value: 'wallet',         label: 'محفظة إلكترونية' },
];

const EMPTY_ITEM = { product_name: '', quantity: 1, unit_price: 0 };

/* ── Component ───────────────────────────────────────────── */

export default function SalesReturnsPage() {
  // ── List state ──
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const pageSize = 20;
  const [actionLoading, setActionLoading] = useState(null);

  // ── Create modal state ──
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [salesOrders, setSalesOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  const [formData, setFormData] = useState({
    sales_order: '',
    customer: '',
    return_date: new Date().toISOString().split('T')[0],
    reason: '',
    refund_method: '',
    items: [{ ...EMPTY_ITEM }],
    notes: '',
  });

  // ── Helpers ──
  const resetForm = () => {
    setFormData({
      sales_order: '',
      customer: '',
      return_date: new Date().toISOString().split('T')[0],
      reason: '',
      refund_method: '',
      items: [{ ...EMPTY_ITEM }],
      notes: '',
    });
    setFormErrors({});
  };

  const numberLocale = 'ar-SA';

  const formatAmount = (val) =>
    Number(val || 0).toLocaleString(numberLocale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  // ── Fetch returns list ──
  const fetchReturns = useCallback(
    async (page = 1) => {
      setLoading(true);
      try {
        const params = {
          page,
          search: searchTerm || undefined,
          status: statusFilter || undefined,
        };
        const response = await returnsAPI.list(params);
        const data = response.data;
        setReturns(data.results || (Array.isArray(data) ? data : []));
        setTotalCount(data.count || data.length || 0);
        setCurrentPage(page);
      } catch {
        toast.error('فشل في تحميل الإرجاعات');
      } finally {
        setLoading(false);
      }
    },
    [searchTerm, statusFilter]
  );

  useEffect(() => {
    fetchReturns(1);
  }, [fetchReturns]);

  // ── Fetch dropdown data for create modal ──
  const fetchDropdownData = useCallback(async () => {
    try {
      const [ordersRes, customersRes] = await Promise.all([
        ordersAPI.list({ page_size: 200, status: 'delivered' }),
        customersAPI.list({ page_size: 200 }),
      ]);
      setSalesOrders(ordersRes.data.results || ordersRes.data || []);
      setCustomers(customersRes.data.results || customersRes.data || []);
    } catch {
      // Silently fail – dropdowns will be empty
    }
  }, []);

  useEffect(() => {
    if (showCreateModal) {
      fetchDropdownData();
    }
  }, [showCreateModal, fetchDropdownData]);

  // ── Auto-fill customer when order is selected ──
  const handleOrderChange = (orderId) => {
    setFormData((prev) => ({ ...prev, sales_order: orderId }));
    const selectedOrder = salesOrders.find((o) => String(o.id) === String(orderId));
    if (selectedOrder) {
      setFormData((prev) => ({
        ...prev,
        sales_order: orderId,
        customer: selectedOrder.customer || '',
        items:
          selectedOrder.items && selectedOrder.items.length > 0
            ? selectedOrder.items.map((item) => ({
                product_name: item.product_name || '',
                quantity: item.quantity || 1,
                unit_price: item.unit_price || 0,
              }))
            : [{ ...EMPTY_ITEM }],
      }));
    }
  };

  // ── Dynamic items management ──
  const addItemRow = () => {
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, { ...EMPTY_ITEM }],
    }));
  };

  const removeItemRow = (index) => {
    if (formData.items.length <= 1) return;
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  const updateItem = (index, field, value) => {
    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((item, i) =>
        i === index ? { ...item, [field]: field === 'product_name' ? value : Number(value) || 0 } : item
      ),
    }));
  };

  const totalAmount = formData.items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0),
    0
  );

  // ── Validate & create ──
  const validateForm = () => {
    const errors = {};
    if (!formData.sales_order) errors.sales_order = 'يرجى اختيار أمر البيع';
    if (!formData.customer) errors.customer = 'يرجى تحديد العميل';
    if (!formData.return_date) errors.return_date = 'يرجى تحديد تاريخ الإرجاع';
    if (!formData.reason) errors.reason = 'يرجى اختيار سبب الإرجاع';
    if (!formData.refund_method) errors.refund_method = 'يرجى اختيار طريقة الاسترداد';

    const itemErrors = formData.items.map((item, idx) => {
      const e = {};
      if (!item.product_name?.trim()) e.product_name = 'اسم المنتج مطلوب';
      if (!item.quantity || item.quantity < 1) e.quantity = 'الكمية مطلوبة';
      return e;
    });
    if (itemErrors.some((e) => Object.keys(e).length > 0)) {
      errors.items = itemErrors;
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const payload = {
        sales_order: formData.sales_order,
        customer: formData.customer,
        return_date: formData.return_date,
        reason: formData.reason,
        refund_method: formData.refund_method,
        items: formData.items.map((item) => ({
          product_name: item.product_name,
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price),
        })),
        notes: formData.notes,
      };
      await returnsAPI.create(payload);
      toast.success('تم إنشاء الإرجاع بنجاح');
      setShowCreateModal(false);
      resetForm();
      fetchReturns(1);
    } catch (error) {
      const data = error.response?.data;
      if (data && typeof data === 'object') {
        const fieldErrors = {};
        Object.keys(data).forEach((key) => {
          if (key !== 'message' && key !== 'error') {
            fieldErrors[key] = Array.isArray(data[key]) ? data[key][0] : data[key];
          }
        });
        if (Object.keys(fieldErrors).length > 0) {
          setFormErrors(fieldErrors);
        } else {
          toast.error(data.message || data.error || 'فشل في إنشاء الإرجاع');
        }
      } else {
        toast.error('فشل في إنشاء الإرجاع');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // ── Process action (approve / process / reject / cancel) ──
  const handleAction = async (returnItem, action) => {
    setActionLoading(returnItem.id);
    try {
      await returnsAPI.process(returnItem.id, action, '');
      toast.success(`تم ${ACTION_LABELS[action]?.label || action} بنجاح`);
      fetchReturns(currentPage);
    } catch (error) {
      toast.error(error.response?.data?.error || error.response?.data?.detail || `فشل في تنفيذ ${ACTION_LABELS[action]?.label || action}`);
    } finally {
      setActionLoading(null);
    }
  };

  // ── Pagination ──
  const totalPages = Math.ceil(totalCount / pageSize);

  // ── Render ──
  return (
    <div className="space-y-6">
      {/* ─── Header ─── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
            <RotateCcw className="w-7 h-7 text-riadah-500 dark:text-accent-400" />
            إرجاعات المبيعات
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            عرض وإدارة إرجاعات المبيعات ومعالجة طلبات الاسترداد
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowCreateModal(true);
          }}
          className="flex items-center gap-2 bg-riadah-500 dark:bg-riadah-700 hover:bg-riadah-600 dark:hover:bg-riadah-800 text-white font-medium px-4 py-2.5 rounded-lg transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          إنشاء إرجاع
        </button>
      </div>

      {/* ─── Filters ─── */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-gray-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="بحث بالرقم، العميل، أو السبب..."
            className="w-full pr-10 pl-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white dark:placeholder-gray-400"
          />
        </div>
        <div className="relative">
          <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="appearance-none pr-9 pl-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 bg-white dark:bg-gray-700 text-sm text-gray-900 dark:text-white"
          >
            <option value="">جميع الحالات</option>
            {Object.entries(STATUS_CONFIG).map(([key, val]) => (
              <option key={key} value={key}>
                {val.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ─── Returns table ─── */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-accent-500" />
          </div>
        ) : returns.length === 0 ? (
          <div className="text-center py-20 text-gray-400 dark:text-gray-500">
            <RotateCcw className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
            <p className="text-lg font-medium text-gray-500 dark:text-gray-400">لا توجد إرجاعات</p>
            <p className="text-sm mt-1">
              {searchTerm || statusFilter
                ? 'لا توجد نتائج مطابقة لمعايير البحث'
                : 'لم يتم إنشاء أي إرجاع بعد'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-700">
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    رقم الإرجاع
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    رقم الطلب
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    العميل
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    السبب
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    الحالة
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    المبلغ
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    طريقة الاسترداد
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    التاريخ
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    الإجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {returns.map((ret) => {
                  const statusCfg = STATUS_CONFIG[ret.status] || STATUS_CONFIG.requested;
                  const transitions = STATUS_TRANSITIONS[ret.status] || [];
                  const reasonLabel =
                    REASON_OPTIONS.find((r) => r.value === ret.reason)?.label || ret.reason || '-';
                  const refundLabel =
                    REFUND_METHOD_OPTIONS.find((m) => m.value === ret.refund_method)?.label ||
                    ret.refund_method ||
                    '-';

                  return (
                    <tr
                      key={ret.id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <span className="font-mono text-sm font-semibold text-riadah-700 dark:text-accent-300 bg-riadah-50 dark:bg-riadah-900/30 px-2 py-1 rounded">
                          {ret.return_number || `RET-${String(ret.id).padStart(4, '0')}`}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">
                        {ret.order_number || '-'}
                      </td>
                      <td className="px-4 py-3 text-gray-900 dark:text-gray-100">
                        {ret.customer_name || '-'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300 max-w-[160px] truncate">
                        {reasonLabel}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${statusCfg.color}`}
                        >
                          {statusCfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm font-semibold text-gray-900 dark:text-gray-100" dir="ltr">
                        {formatAmount(ret.total_amount)} ر.س
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                        {refundLabel}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                        {ret.return_date || ret.created_at || '-'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 flex-wrap">
                          {transitions.length > 0 ? (
                            transitions.map((action) => {
                              const actionCfg = ACTION_LABELS[action];
                              const Icon = actionCfg?.icon || Play;
                              return (
                                <button
                                  key={action}
                                  onClick={() => handleAction(ret, action)}
                                  disabled={actionLoading === ret.id}
                                  className={`p-1.5 rounded-lg transition-colors text-xs font-medium px-2 inline-flex items-center gap-1 ${actionCfg?.color || ''} disabled:opacity-50`}
                                  title={actionCfg?.label || action}
                                >
                                  {actionLoading === ret.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <>
                                      <Icon className="w-3.5 h-3.5" />
                                      {actionCfg?.label}
                                    </>
                                  )}
                                </button>
                              );
                            })
                          ) : (
                            <span className="text-xs text-gray-400 dark:text-gray-500">-</span>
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

        {/* ─── Pagination ─── */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              عرض {((currentPage - 1) * pageSize) + 1} - {Math.min(currentPage * pageSize, totalCount)} من {totalCount}
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => fetchReturns(currentPage - 1)}
                disabled={currentPage <= 1}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="px-3 py-1 text-sm font-medium text-accent-500 dark:text-accent-400 bg-riadah-50 dark:bg-riadah-900/30 rounded-lg">
                {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => fetchReturns(currentPage + 1)}
                disabled={currentPage >= totalPages}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ─── Create Return Modal ─── */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-sm"
            onClick={() => {
              setShowCreateModal(false);
              resetForm();
            }}
          />

          {/* Modal panel */}
          <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-xl dark:shadow-gray-900/50 w-full max-w-3xl max-h-[90vh] overflow-y-auto border border-gray-200 dark:border-gray-700">
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800 rounded-t-2xl z-10">
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                <FileText className="w-5 h-5 text-riadah-500 dark:text-accent-400" />
                إنشاء إرجاع جديد
              </h3>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  resetForm();
                }}
                className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleCreateSubmit} className="p-5 space-y-4">
              {/* Row 1: Order + Customer */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    أمر البيع <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.sales_order}
                    onChange={(e) => handleOrderChange(e.target.value)}
                    className={`w-full px-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white ${
                      formErrors.sales_order
                        ? 'border-red-400 bg-red-50 dark:bg-red-900/20'
                        : 'border-gray-300 dark:border-gray-600'
                    }`}
                  >
                    <option value="">اختر أمر البيع...</option>
                    {salesOrders.map((order) => (
                      <option key={order.id} value={order.id}>
                        {order.order_number} — {order.customer_name || ''}
                      </option>
                    ))}
                  </select>
                  {formErrors.sales_order && (
                    <p className="text-red-500 text-xs mt-1">{formErrors.sales_order}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    العميل <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.customer}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, customer: e.target.value }))
                    }
                    className={`w-full px-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white ${
                      formErrors.customer
                        ? 'border-red-400 bg-red-50 dark:bg-red-900/20'
                        : 'border-gray-300 dark:border-gray-600'
                    }`}
                  >
                    <option value="">اختر العميل...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {formErrors.customer && (
                    <p className="text-red-500 text-xs mt-1">{formErrors.customer}</p>
                  )}
                </div>
              </div>

              {/* Row 2: Date + Reason + Refund Method */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    تاريخ الإرجاع <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.return_date}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, return_date: e.target.value }))
                    }
                    className={`w-full px-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white ${
                      formErrors.return_date
                        ? 'border-red-400 bg-red-50 dark:bg-red-900/20'
                        : 'border-gray-300 dark:border-gray-600'
                    }`}
                  />
                  {formErrors.return_date && (
                    <p className="text-red-500 text-xs mt-1">{formErrors.return_date}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    سبب الإرجاع <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.reason}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, reason: e.target.value }))
                    }
                    className={`w-full px-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white ${
                      formErrors.reason
                        ? 'border-red-400 bg-red-50 dark:bg-red-900/20'
                        : 'border-gray-300 dark:border-gray-600'
                    }`}
                  >
                    <option value="">اختر السبب...</option>
                    {REASON_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {formErrors.reason && (
                    <p className="text-red-500 text-xs mt-1">{formErrors.reason}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    طريقة الاسترداد <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.refund_method}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, refund_method: e.target.value }))
                    }
                    className={`w-full px-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white ${
                      formErrors.refund_method
                        ? 'border-red-400 bg-red-50 dark:bg-red-900/20'
                        : 'border-gray-300 dark:border-gray-600'
                    }`}
                  >
                    <option value="">اختر طريقة الاسترداد...</option>
                    {REFUND_METHOD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {formErrors.refund_method && (
                    <p className="text-red-500 text-xs mt-1">{formErrors.refund_method}</p>
                  )}
                </div>
              </div>

              {/* ── Items ── */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    المنتجات المرتجعة <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={addItemRow}
                    className="text-xs text-riadah-600 dark:text-accent-400 hover:text-riadah-700 dark:hover:text-accent-300 font-medium flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    إضافة منتج
                  </button>
                </div>

                {Array.isArray(formErrors.items) && formErrors.items.some((e) => Object.keys(e).length > 0) && (
                  <p className="text-red-500 text-xs mb-2">يرجى ملء جميع حقول المنتجات</p>
                )}

                <div className="space-y-2">
                  {formData.items.map((item, idx) => {
                    const itemErr = Array.isArray(formErrors.items) ? formErrors.items[idx] : {};
                    return (
                      <div
                        key={idx}
                        className="flex items-start gap-2 bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3"
                      >
                        <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <div>
                            <input
                              type="text"
                              value={item.product_name}
                              onChange={(e) => updateItem(idx, 'product_name', e.target.value)}
                              placeholder="اسم المنتج"
                              className={`w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 ${
                                itemErr?.product_name
                                  ? 'border-red-400 bg-red-50 dark:bg-red-900/20'
                                  : 'border-gray-300 dark:border-gray-600'
                              }`}
                            />
                            {itemErr?.product_name && (
                              <p className="text-red-500 text-xs mt-0.5">{itemErr.product_name}</p>
                            )}
                          </div>
                          <div>
                            <input
                              type="number"
                              min="1"
                              value={item.quantity}
                              onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
                              placeholder="الكمية"
                              className={`w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 ${
                                itemErr?.quantity
                                  ? 'border-red-400 bg-red-50 dark:bg-red-900/20'
                                  : 'border-gray-300 dark:border-gray-600'
                              }`}
                            />
                            {itemErr?.quantity && (
                              <p className="text-red-500 text-xs mt-0.5">{itemErr.quantity}</p>
                            )}
                          </div>
                          <div>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={item.unit_price}
                              onChange={(e) => updateItem(idx, 'unit_price', e.target.value)}
                              placeholder="سعر الوحدة"
                              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:ring-2 focus:ring-accent-500 focus:border-accent-500 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400"
                            />
                          </div>
                        </div>
                        {/* Remove button */}
                        <button
                          type="button"
                          onClick={() => removeItemRow(idx)}
                          disabled={formData.items.length <= 1}
                          className="p-2 text-gray-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed mt-0.5"
                          title="إزالة المنتج"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Total */}
                <div className="flex items-center justify-between mt-3 px-2 text-sm">
                  <span className="font-medium text-gray-600 dark:text-gray-300">
                    إجمالي المبلغ:
                  </span>
                  <span
                    className="font-bold text-lg text-gray-900 dark:text-gray-100"
                    dir="ltr"
                  >
                    {formatAmount(totalAmount)} ر.س
                  </span>
                </div>
              </div>

              {/* ── Notes ── */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  ملاحظات
                </label>
                <textarea
                  value={formData.notes}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  rows={3}
                  className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 resize-none"
                  placeholder="ملاحظات إضافية..."
                />
              </div>

              {/* ── Actions ── */}
              <div className="flex items-center gap-3 pt-3 border-t border-gray-200 dark:border-gray-700">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 bg-riadah-500 dark:bg-riadah-700 hover:bg-riadah-600 dark:hover:bg-riadah-800 disabled:opacity-50 text-white font-medium py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      جاري الحفظ...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      إنشاء الإرجاع
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    resetForm();
                  }}
                  className="px-6 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
