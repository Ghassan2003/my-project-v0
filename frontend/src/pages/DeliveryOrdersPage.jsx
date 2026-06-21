/**
 * Delivery Orders management page.
 * Lists deliveries with status filtering, creation modal, and status transitions.
 */

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { deliveriesAPI, ordersAPI, customersAPI } from '../api';
import {
  Truck, Plus, Search, X, Save, Loader2,
  ChevronLeft, ChevronRight, Filter,
  PackageCheck, MapPin, Globe, User, FileText, XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';

// ── Status configuration ──────────────────────────────────────────────────────
const STATUS_CONFIG = {
  pending: {
    label: 'معلق',
    color: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
    dot: 'bg-gray-500',
  },
  preparing: {
    label: 'قيد التحضير',
    color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
    dot: 'bg-yellow-500',
  },
  shipped: {
    label: 'تم الشحن',
    color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
    dot: 'bg-blue-500',
  },
  in_transit: {
    label: 'قيد التوصيل',
    color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
    dot: 'bg-orange-500',
  },
  delivered: {
    label: 'تم التسليم',
    color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    dot: 'bg-green-500',
  },
  cancelled: {
    label: 'ملغي',
    color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
    dot: 'bg-red-500',
  },
};

// ── Valid status transitions ──────────────────────────────────────────────────
const STATUS_TRANSITIONS = {
  pending: [
    { status: 'preparing', label: 'بدء التحضير', color: 'text-yellow-600 dark:text-yellow-400 hover:bg-yellow-50 dark:hover:bg-yellow-900/20' },
    { status: 'cancelled', label: 'إلغاء', color: 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20' },
  ],
  preparing: [
    { status: 'shipped', label: 'شحن', color: 'text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20' },
    { status: 'cancelled', label: 'إلغاء', color: 'text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20' },
  ],
  shipped: [
    { status: 'in_transit', label: 'قيد التوصيل', color: 'text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-900/20' },
  ],
  in_transit: [
    { status: 'delivered', label: 'تم التسليم', color: 'text-green-600 dark:text-green-400 hover:bg-green-50 dark:hover:bg-green-900/20' },
  ],
  delivered: [],
  cancelled: [],
};

// ── Empty form template ─────────────────────────────────────────────────────
const emptyForm = {
  sales_order: '',
  customer: '',
  shipping_address: '',
  city: '',
  country: '',
  carrier_name: '',
  tracking_number: '',
  notes: '',
};

export default function DeliveryOrdersPage() {
  const { isSales } = useAuth();
  const { t, locale } = useI18n();

  // ── Table state ────────────────────────────────────────────────────────────
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [actionLoading, setActionLoading] = useState(null);
  const pageSize = 20;

  // ── Modal state ──────────────────────────────────────────────────────────
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const [formErrors, setFormErrors] = useState({});
  const [formLoading, setFormLoading] = useState(false);

  // ── Dropdown data ─────────────────────────────────────────────────────────
  const [ordersList, setOrdersList] = useState([]);
  const [customersList, setCustomersList] = useState([]);

  // ── Fetch deliveries ─────────────────────────────────────────────────────
  const fetchDeliveries = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const params = {
        page,
        search: searchTerm || undefined,
        status: statusFilter || undefined,
      };
      const response = await deliveriesAPI.list(params);
      const data = response.data;
      setDeliveries(data.results || (Array.isArray(data) ? data : []));
      setTotalCount(data.count || data.length || 0);
      setCurrentPage(page);
    } catch {
      toast.error('فشل في تحميل أوامر التسليم');
    } finally {
      setLoading(false);
    }
  }, [searchTerm, statusFilter]);

  useEffect(() => { fetchDeliveries(1); }, [fetchDeliveries]);

  // ── Fetch dropdown data for modal ────────────────────────────────────────
  const fetchDropdownData = useCallback(async () => {
    try {
      // Fetch confirmed and shipped orders
      const ordersRes = await ordersAPI.list({ status: 'confirmed', page_size: 200 });
      const confirmedOrders = ordersRes.data.results || (Array.isArray(ordersRes.data) ? ordersRes.data : []);

      const shippedRes = await ordersAPI.list({ status: 'shipped', page_size: 200 });
      const shippedOrders = shippedRes.data.results || (Array.isArray(shippedRes.data) ? shippedRes.data : []);

      setOrdersList([...confirmedOrders, ...shippedOrders]);
    } catch {
      // Silently fail — dropdown will be empty
    }

    try {
      const customersRes = await customersAPI.list({ page_size: 200 });
      setCustomersList(customersRes.data.results || (Array.isArray(customersRes.data) ? customersRes.data : []));
    } catch {
      // Silently fail — dropdown will be empty
    }
  }, []);

  // ── Handle create modal ──────────────────────────────────────────────────
  const openCreateModal = () => {
    setFormData(emptyForm);
    setFormErrors({});
    fetchDropdownData();
    setShowCreateModal(true);
  };

  const closeCreateModal = () => {
    setShowCreateModal(false);
    setFormData(emptyForm);
    setFormErrors({});
  };

  // ── Auto-fill customer when sales order is selected ───────────────────────
  const handleOrderSelect = (orderId) => {
    const selectedOrder = ordersList.find((o) => o.id === Number(orderId));
    if (selectedOrder) {
      setFormData((prev) => ({
        ...prev,
        sales_order: orderId,
        customer: selectedOrder.customer || selectedOrder.customer_id || '',
        shipping_address: prev.shipping_address || selectedOrder.shipping_address || '',
        city: prev.city || selectedOrder.city || '',
        country: prev.country || selectedOrder.country || '',
      }));
    } else {
      setFormData((prev) => ({ ...prev, sales_order: orderId }));
    }
  };

  // ── Validate form ─────────────────────────────────────────────────────────
  const validateForm = () => {
    const errors = {};
    if (!formData.sales_order) errors.sales_order = 'يرجى اختيار أمر البيع';
    if (!formData.customer) errors.customer = 'يرجى اختيار العميل';
    if (!formData.shipping_address.trim()) errors.shipping_address = 'يرجى إدخال عنوان الشحن';
    if (!formData.city.trim()) errors.city = 'يرجى إدخال المدينة';
    if (!formData.carrier_name.trim()) errors.carrier_name = 'يرجى إدخال اسم الناقل';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // ── Submit create ──────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setFormLoading(true);
    try {
      await deliveriesAPI.create(formData);
      toast.success('تم إنشاء أمر التسليم بنجاح');
      closeCreateModal();
      fetchDeliveries(currentPage);
    } catch (error) {
      const data = error.response?.data;
      if (data) {
        const fieldErrors = {};
        Object.keys(data).forEach((key) => {
          if (key !== 'message' && key !== 'error' && key !== 'detail') {
            fieldErrors[key] = Array.isArray(data[key]) ? data[key][0] : data[key];
          }
        });
        if (Object.keys(fieldErrors).length > 0) setFormErrors(fieldErrors);
        else toast.error(data.message || data.detail || data.error || 'فشل في إنشاء أمر التسليم');
      } else {
        toast.error('فشل في إنشاء أمر التسليم');
      }
    } finally {
      setFormLoading(false);
    }
  };

  // ── Change status ────────────────────────────────────────────────────────
  const handleChangeStatus = async (delivery, newStatus) => {
    setActionLoading(delivery.id);
    try {
      await deliveriesAPI.changeStatus(delivery.id, newStatus);
      toast.success('تم تحديث الحالة بنجاح');
      fetchDeliveries(currentPage);
    } catch (error) {
      const msg = error.response?.data?.error || error.response?.data?.detail || 'فشل في تحديث الحالة';
      toast.error(msg);
    } finally {
      setActionLoading(null);
    }
  };

  // ── Pagination ────────────────────────────────────────────────────────────
  const totalPages = Math.ceil(totalCount / pageSize);

  // ── Render helpers ───────────────────────────────────────────────────────
  const getStatusBadge = (status) => {
    const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.pending;
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${cfg.color}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
        {cfg.label}
      </span>
    );
  };

  const renderTransitions = (delivery) => {
    const transitions = STATUS_TRANSITIONS[delivery.status] || [];
    if (transitions.length === 0) return null;

    return (
      <div className="flex items-center gap-1 flex-wrap">
        {transitions.map((tr) => (
          <button
            key={tr.status}
            onClick={() => handleChangeStatus(delivery, tr.status)}
            disabled={actionLoading === delivery.id}
            className={`p-1.5 rounded-lg transition-colors text-xs font-medium px-2 ${tr.color} disabled:opacity-40`}
            title={tr.label}
          >
            {actionLoading === delivery.id ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              tr.label
            )}
          </button>
        ))}
      </div>
    );
  };

  const inputClass = (field) =>
    `w-full px-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 ${
      formErrors[field]
        ? 'border-red-400 bg-red-50 dark:bg-red-900/20'
        : 'border-gray-300 dark:border-gray-600'
    } dark:bg-gray-700 dark:text-white dark:placeholder-gray-400`;

  return (
    <div className="space-y-6">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            أوامر التسليم
          </h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            إدارة ومتابعة أوامر التسليم والشحن
          </p>
        </div>
        {isSales && (
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 bg-riadah-500 dark:bg-riadah-700 hover:bg-riadah-600 dark:hover:bg-riadah-800 text-white font-medium px-4 py-2.5 rounded-lg transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            إنشاء أمر تسليم
          </button>
        )}
      </div>

      {/* ── Filters ────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 dark:text-gray-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            placeholder="بحث برقم التسليم أو التتبع أو العميل..."
            className="w-full pr-10 pl-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-white dark:placeholder-gray-400"
          />
        </div>

        {/* Status dropdown */}
        <div className="relative">
          <Filter className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 dark:text-gray-500" />
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
            className="appearance-none pr-9 pl-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-accent-500 bg-white dark:bg-gray-700 text-sm text-gray-900 dark:text-white"
          >
            <option value="">جميع الحالات</option>
            {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
              <option key={key} value={key}>{cfg.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* ── Deliveries table ───────────────────────────────────────────────── */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-accent-500" />
          </div>
        ) : deliveries.length === 0 ? (
          <div className="text-center py-20 text-gray-400 dark:text-gray-500">
            <Truck className="w-16 h-16 mx-auto mb-4 text-gray-300 dark:text-gray-600" />
            <p className="text-lg font-medium text-gray-500 dark:text-gray-400">
              لا توجد أوامر تسليم
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-700">
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    رقم التسليم
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    رقم الطلب
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    العميل
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    المدينة
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    الناقل
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    رقم التتبع
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    الحالة
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    تاريخ الشحن
                  </th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">
                    الإجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {deliveries.map((delivery) => (
                  <tr
                    key={delivery.id}
                    className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors"
                  >
                    {/* Delivery Number */}
                    <td className="px-4 py-3">
                      <span className="font-mono text-sm font-semibold text-riadah-700 dark:text-accent-300 bg-riadah-50 dark:bg-riadah-900/30 px-2 py-1 rounded">
                        {delivery.delivery_number}
                      </span>
                    </td>

                    {/* Order Number */}
                    <td className="px-4 py-3">
                      <span className="text-sm text-gray-600 dark:text-gray-300">
                        {delivery.order_number || delivery.sales_order_number || '-'}
                      </span>
                    </td>

                    {/* Customer */}
                    <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">
                      {delivery.customer_name || '-'}
                    </td>

                    {/* City */}
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {delivery.city || '-'}
                    </td>

                    {/* Carrier */}
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {delivery.carrier_name || '-'}
                    </td>

                    {/* Tracking */}
                    <td className="px-4 py-3">
                      <span className="text-sm font-mono text-gray-600 dark:text-gray-300" dir="ltr">
                        {delivery.tracking_number || '-'}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-4 py-3">
                      {getStatusBadge(delivery.status)}
                    </td>

                    {/* Shipping Date */}
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                      {delivery.shipping_date || delivery.created_at || '-'}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3">
                      {isSales && renderTransitions(delivery)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ── Pagination ──────────────────────────────────────────────────── */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              عرض {((currentPage - 1) * pageSize) + 1} - {Math.min(currentPage * pageSize, totalCount)} من {totalCount}
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => fetchDeliveries(currentPage - 1)}
                disabled={currentPage <= 1}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <span className="px-3 py-1 text-sm font-medium text-accent-500 dark:text-accent-400 bg-riadah-50 dark:bg-riadah-900/30 rounded-lg">
                {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => fetchDeliveries(currentPage + 1)}
                disabled={currentPage >= totalPages}
                className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Create Modal ────────────────────────────────────────────────────── */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={closeCreateModal}
          />

          {/* Panel */}
          <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-fade-in border border-gray-200 dark:border-gray-700">
            {/* Modal header */}
            <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700">
              <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                <PackageCheck className="w-5 h-5 text-accent-500" />
                إنشاء أمر تسليم جديد
              </h3>
              <button
                onClick={closeCreateModal}
                className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {/* Sales Order */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  <FileText className="inline w-3.5 h-3.5 ml-1" />
                  أمر البيع <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.sales_order}
                  onChange={(e) => handleOrderSelect(e.target.value)}
                  className={inputClass('sales_order')}
                >
                  <option value="">اختر أمر البيع...</option>
                  {ordersList.map((order) => (
                    <option key={order.id} value={order.id}>
                      {order.order_number} — {order.customer_name || ''}
                    </option>
                  ))}
                </select>
                {formErrors.sales_order && (
                  <p className="text-red-500 text-xs mt-1">{formErrors.sales_order}</p>
                )}
              </div>

              {/* Customer */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  <User className="inline w-3.5 h-3.5 ml-1" />
                  العميل <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.customer}
                  onChange={(e) => setFormData({ ...formData, customer: e.target.value })}
                  className={inputClass('customer')}
                >
                  <option value="">اختر العميل...</option>
                  {customersList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {formErrors.customer && (
                  <p className="text-red-500 text-xs mt-1">{formErrors.customer}</p>
                )}
              </div>

              {/* Shipping Address */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  <MapPin className="inline w-3.5 h-3.5 ml-1" />
                  عنوان الشحن <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={formData.shipping_address}
                  onChange={(e) => setFormData({ ...formData, shipping_address: e.target.value })}
                  rows={2}
                  className={`${inputClass('shipping_address')} resize-none`}
                  placeholder="أدخل عنوان الشحن التفصيلي"
                />
                {formErrors.shipping_address && (
                  <p className="text-red-500 text-xs mt-1">{formErrors.shipping_address}</p>
                )}
              </div>

              {/* City + Country */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    <MapPin className="inline w-3.5 h-3.5 ml-1" />
                    المدينة <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className={inputClass('city')}
                    placeholder="مثال: الرياض"
                  />
                  {formErrors.city && (
                    <p className="text-red-500 text-xs mt-1">{formErrors.city}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    <Globe className="inline w-3.5 h-3.5 ml-1" />
                    الدولة
                  </label>
                  <input
                    type="text"
                    value={formData.country}
                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                    className={inputClass('country')}
                    placeholder="مثال: السعودية"
                  />
                  {formErrors.country && (
                    <p className="text-red-500 text-xs mt-1">{formErrors.country}</p>
                  )}
                </div>
              </div>

              {/* Carrier + Tracking */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    <Truck className="inline w-3.5 h-3.5 ml-1" />
                    اسم الناقل <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.carrier_name}
                    onChange={(e) => setFormData({ ...formData, carrier_name: e.target.value })}
                    className={inputClass('carrier_name')}
                    placeholder="مثال: أرامكس"
                  />
                  {formErrors.carrier_name && (
                    <p className="text-red-500 text-xs mt-1">{formErrors.carrier_name}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    رقم التتبع
                  </label>
                  <input
                    type="text"
                    value={formData.tracking_number}
                    onChange={(e) => setFormData({ ...formData, tracking_number: e.target.value })}
                    className={inputClass('tracking_number')}
                    placeholder="رقم التتبع"
                    dir="ltr"
                  />
                  {formErrors.tracking_number && (
                    <p className="text-red-500 text-xs mt-1">{formErrors.tracking_number}</p>
                  )}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  ملاحظات
                </label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={3}
                  className={`${inputClass('notes')} resize-none`}
                  placeholder="ملاحظات إضافية..."
                />
              </div>

              {/* Form actions */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={formLoading}
                  className="flex-1 bg-riadah-500 dark:bg-riadah-700 hover:bg-riadah-600 dark:hover:bg-riadah-800 disabled:bg-accent-400 text-white font-medium py-2.5 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {formLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      جاري الإنشاء...
                    </>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      إنشاء أمر التسليم
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={closeCreateModal}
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
