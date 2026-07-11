/**
 * Invoicing system page – الفوترة (RTL Arabic ERP)
 * Tabs: Invoices, Payments, Payment Reminders
 */
import { useState, useEffect, useCallback, useRef } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { invoicingAPI } from '../api';
import {
  FileText, Plus, Search, Eye, Loader2, ChevronLeft, ChevronRight, X, Save,
  Trash2, RotateCcw, Send, CheckCircle, Copy, Ban, Download, CreditCard, Bell,
  AlertTriangle, DollarSign, Receipt, Clock,
} from 'lucide-react';
import toast from 'react-hot-toast';
/* eslint-disable react/prop-types */

const ITYPE_CLS = {
  sales: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300',
  purchase: 'bg-riadah-100 text-riadah-700 dark:bg-riadah-900/30 dark:text-accent-300',
  credit_note: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
  debit_note: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
};
const STS_CLS = {
  draft: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  sent: 'bg-sky-100 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300',
  accepted: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  overdue: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
};
const PSTS_CLS = {
  paid: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  unpaid: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  partial: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
};
const badge = (clsMap, labelFn, key, t) => { const cls = clsMap[key] || ''; return <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>{t(labelFn(key))}</span>; };
const IP = 'text-right px-3 py-3 text-xs font-semibold text-gray-500 dark:text-gray-400 whitespace-nowrap';

export default function InvoicingPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState('invoices');
  const tabs = [
    { key: 'invoices', label: t('inv_tabInvoices'), icon: FileText },
    { key: 'payments', label: t('inv_tabPayments'), icon: CreditCard },
    { key: 'reminders', label: t('inv_tabReminders'), icon: Bell },
  ];
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('inv_pageTitle')}</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">{t('inv_pageDesc')}</p>
      </div>
      <div className="flex gap-2 bg-white dark:bg-gray-800 rounded-xl p-1.5 shadow-sm border border-gray-100 dark:border-gray-700">
        {tabs.map((tabItem) => (
          <button key={tabItem.key} onClick={() => setTab(tabItem.key)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${tab === tabItem.key ? 'bg-riadah-500 dark:bg-riadah-700 text-white shadow-sm' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'}`}>
            <tabItem.icon className="w-4 h-4" />{tabItem.label}
          </button>
        ))}
      </div>
      {tab === 'invoices' && <InvoicesTab />}
      {tab === 'payments' && <PaymentsTab />}
      {tab === 'reminders' && <RemindersTab />}
    </div>
  );
}

/* ===== TAB 1 — INVOICES ===== */
function InvoicesTab() {
  const { t, locale } = useI18n();
  const nl = locale === 'ar' ? 'ar-SA' : 'en-US';
  const fmt = (v) => Number(v || 0).toLocaleString(nl, { minimumFractionDigits: 2 });
  const [invoices, setInvoices] = useState([]);
  const [stats, setStats] = useState({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tf, setTf] = useState('');
  const [sf, setSf] = useState('');
  const [pf, setPf] = useState('');
  const [df, setDf] = useState('');
  const [dt, setDt] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const ps = 20;
  const [exporting, setExporting] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [showDetail, setShowDetail] = useState(null);
  const [detailData, setDetailData] = useState(null);
  const [aLoading, setALoading] = useState(null);
  const [form, setForm] = useState({ invoice_type: 'sales', customer: '', items: [{ description: '', quantity: 1, unit_price: 0 }], discount: 0 });
  const [fLoading, setFLoading] = useState(false);

  const itypeLabel = (k) => ({ sales: 'inv_invoiceSales', purchase: 'inv_invoicePurchase', credit_note: 'inv_creditNote', debit_note: 'inv_debitNote' })[k] || k;
  const stsLabel = (k) => ({ draft: 'inv_statusDraft', sent: 'inv_statusSent', accepted: 'inv_statusAccepted', cancelled: 'inv_statusCancelled', overdue: 'inv_statusOverdue' })[k] || k;
  const pstsLabel = (k) => ({ paid: 'inv_payStatusPaid', unpaid: 'inv_payStatusUnpaid', partial: 'inv_payStatusPartial' })[k] || k;

  const fetchRef = useRef(null);
  const fetch = useCallback(async (p = 1) => {
    fetchRef.current?.abort();
    const controller = new AbortController();
    fetchRef.current = controller;
    setLoading(true);
    try {
      const params = { page: p, search: search || undefined, invoice_type: tf || undefined, status: sf || undefined, payment_status: pf || undefined, date_from: df || undefined, date_to: dt || undefined, signal: controller.signal };
      const [ir, sr] = await Promise.all([invoicingAPI.getInvoices(params), invoicingAPI.getStats({ signal: controller.signal }).catch(() => null)]);
      if (!controller.signal.aborted) {
        const d = ir.data;
        setInvoices(d.results || (Array.isArray(d) ? d : []));
        setTotal(d.count || d.length || 0);
        if (sr) setStats(sr.data);
        setPage(p);
      }
    } catch (error) {
      if (!error.name?.includes('Abort') && !error.code === 'ERR_CANCELED') {
        toast.error(t('inv_loadFailed'));
      }
    } finally { if (!controller.signal.aborted) setLoading(false); }
  }, [search, tf, sf, pf, df, dt, t]);

  useEffect(() => { fetch(1); return () => fetchRef.current?.abort(); }, [fetch]);
  const resetF = () => { setSearch(''); setTf(''); setSf(''); setPf(''); setDf(''); setDt(''); setPage(1); };

  const handleExport = async () => {
    try { setExporting(true); const r = await invoicingAPI.export(); const u = URL.createObjectURL(new Blob([r.data])); const a = document.createElement('a'); a.href = u; a.download = 'invoices.xlsx'; a.click(); a.remove(); toast.success(t('inv_exportSuccess')); }
    catch { toast.error(t('inv_exportFailed')); } finally { setExporting(false); }
  };

  const act = async (id, fn, msg) => { setALoading(id); try { await fn(); toast.success(msg); fetch(page); } catch (e) { toast.error(e.response?.data?.error || t('error')); } finally { setALoading(null); } };
  const openDetail = async (inv) => { try { const r = await invoicingAPI.getInvoice(inv.id); setDetailData(r.data); setShowDetail(inv.id); } catch { toast.error(t('inv_detailFailed')); } };

  const addItem = () => setForm({ ...form, items: [...form.items, { description: '', quantity: 1, unit_price: 0 }] });
  const rmItem = (i) => setForm({ ...form, items: form.items.filter((_, idx) => idx !== i) });
  const upItem = (i, k, v) => setForm({ ...form, items: form.items.map((it, idx) => idx === i ? { ...it, [k]: k === 'description' ? v : Number(v) || 0 } : it) });
  const sub = form.items.reduce((s, it) => s + it.quantity * it.unit_price, 0);
  const vat = (sub - form.discount) * 0.15;
  const grand = sub - form.discount + vat;

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.customer.trim()) { toast.error(t('inv_customerRequired')); return; }
    setFLoading(true);
    try {
      await invoicingAPI.createInvoice({ ...form, discount: Number(form.discount) || 0 });
      toast.success(t('inv_createSuccess'));
      setShowCreate(false);
      setForm({ invoice_type: 'sales', customer: '', items: [{ description: '', quantity: 1, unit_price: 0 }], discount: 0 });
      fetch(1);
    } catch (err) { toast.error(err.response?.data?.error || t('inv_createFailed')); } finally { setFLoading(false); }
  };

  const tp = Math.ceil(total / ps);
  const statCards = [
    [t('inv_totalInvoices'), stats.total_invoices, FileText, 'from-riadah-400 to-riadah-500'],
    [t('inv_totalAmounts'), fmt(stats.total_amount), DollarSign, 'from-emerald-500 to-emerald-600'],
    [t('inv_paidAmount'), fmt(stats.paid_amount), CheckCircle, 'from-green-500 to-green-600'],
    [t('inv_unpaidAmount'), fmt(stats.unpaid_amount), Clock, 'from-red-500 to-red-600'],
    [t('inv_overdueInvoices'), stats.overdue_count, AlertTriangle, 'from-orange-500 to-orange-600'],
  ];
  const ths = [t('inv_thInvoiceNo'), t('inv_thType'), t('inv_thCustomer'), t('inv_thIssueDate'), t('inv_thDueDate'), t('inv_thAmount'), t('inv_thTax'), t('inv_thPayStatus'), t('inv_thStatus'), t('inv_thActions')];

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {statCards.map(([label, value, Icon, gradient], i) => (
          <div key={i} className={`bg-gradient-to-br ${gradient} rounded-xl p-4 text-white shadow-lg`}>
            <div className="flex items-center justify-between mb-2"><Icon className="w-5 h-5 opacity-80" /><span className="text-xs opacity-80">{label}</span></div>
            <p className="text-xl font-bold">{value ?? '—'}</p>
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <button onClick={resetF} className="text-sm text-gray-500 hover:text-accent-500 dark:text-gray-400 dark:hover:text-accent-400">{t('inv_clearFilters')}</button>
        <div className="flex gap-2">
          <button onClick={handleExport} disabled={exporting} className="bg-green-600 hover:bg-green-700 text-white px-4 py-2.5 rounded-lg flex items-center gap-2 disabled:opacity-50 text-sm font-medium">
            {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}{t('inv_exportExcel')}
          </button>
          <button onClick={() => setShowCreate(true)} className="bg-riadah-500 hover:bg-riadah-600 text-white px-4 py-2.5 rounded-lg flex items-center gap-2 text-sm font-medium">
            <Plus className="w-4 h-4" />{t('inv_createInvoice')}
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={t('search')} className="w-full pr-9 pl-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white text-sm focus:ring-2 focus:ring-accent-500" />
        </div>
        <select value={tf} onChange={(e) => { setTf(e.target.value); setPage(1); }} className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm">
          <option value="">{t('inv_allTypes')}</option>{Object.entries(ITYPE_CLS).map(([k]) => <option key={k} value={k}>{t(itypeLabel(k))}</option>)}
        </select>
        <select value={sf} onChange={(e) => { setSf(e.target.value); setPage(1); }} className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm">
          <option value="">{t('inv_allStatuses')}</option>{Object.entries(STS_CLS).map(([k]) => <option key={k} value={k}>{t(stsLabel(k))}</option>)}
        </select>
        <select value={pf} onChange={(e) => { setPf(e.target.value); setPage(1); }} className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm">
          <option value="">{t('inv_payStatusFilter')}</option>{Object.entries(PSTS_CLS).map(([k]) => <option key={k} value={k}>{t(pstsLabel(k))}</option>)}
        </select>
        <input type="date" value={df} onChange={(e) => { setDf(e.target.value); setPage(1); }} className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm" />
        <input type="date" value={dt} onChange={(e) => { setDt(e.target.value); setPage(1); }} className="border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm" />
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        {loading ? <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-accent-500" /></div>
          : invoices.length === 0 ? <div className="text-center py-20 text-gray-400"><Receipt className="w-16 h-16 mx-auto mb-3 opacity-40" /><p className="font-medium">{t('inv_noInvoices')}</p></div>
          : <div className="overflow-x-auto"><table className="w-full"><thead><tr className="bg-gray-50 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-700">{ths.map((h) => <th key={h} className={IP}>{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">{invoices.map((inv) => (
              <tr key={inv.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                <td className="px-3 py-2.5"><span className="font-mono text-sm font-semibold text-riadah-700 dark:text-accent-300 bg-riadah-50 dark:bg-riadah-900/30 px-2 py-0.5 rounded">{inv.invoice_number}</span></td>
                <td className="px-3 py-2.5">{badge(ITYPE_CLS, itypeLabel, inv.invoice_type, t)}</td>
                <td className="px-3 py-2.5 text-sm font-medium text-gray-900 dark:text-gray-100">{inv.customer_name || inv.supplier_name || '—'}</td>
                <td className="px-3 py-2.5 text-sm text-gray-600 dark:text-gray-300">{inv.issue_date}</td>
                <td className="px-3 py-2.5 text-sm text-gray-600 dark:text-gray-300">{inv.due_date}</td>
                <td className="px-3 py-2.5 text-sm font-semibold text-gray-900 dark:text-gray-100" dir="ltr">{fmt(inv.total_amount)}</td>
                <td className="px-3 py-2.5 text-sm text-gray-600 dark:text-gray-300" dir="ltr">{fmt(inv.vat_amount)}</td>
                <td className="px-3 py-2.5">{badge(PSTS_CLS, pstsLabel, inv.payment_status, t)}</td>
                <td className="px-3 py-2.5">{badge(STS_CLS, stsLabel, inv.status, t)}</td>
                <td className="px-3 py-2.5"><div className="flex items-center gap-1 flex-wrap">
                  <button onClick={() => openDetail(inv)} className="p-1.5 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg" title={t('inv_view')}><Eye className="w-4 h-4" /></button>
                  <button onClick={() => act(inv.id, () => invoicingAPI.sendInvoice(inv.id), t('inv_sentSuccess'))} disabled={aLoading === inv.id} className="p-1.5 text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-900/20 rounded-lg" title={t('inv_send')}><Send className="w-4 h-4" /></button>
                  <button onClick={() => act(inv.id, () => invoicingAPI.changeStatus(inv.id, { status: 'accepted' }), t('inv_acceptedSuccess'))} disabled={aLoading === inv.id} className="p-1.5 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg" title={t('inv_accept')}><CheckCircle className="w-4 h-4" /></button>
                  <button onClick={() => act(inv.id, () => invoicingAPI.changeStatus(inv.id, { status: 'cancelled' }), t('inv_cancelledSuccess'))} disabled={aLoading === inv.id} className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg" title={t('inv_cancelAction')}><Ban className="w-4 h-4" /></button>
                  <button onClick={() => act(inv.id, () => invoicingAPI.duplicateInvoice(inv.id), t('inv_duplicatedSuccess'))} disabled={aLoading === inv.id} className="p-1.5 text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-lg" title={t('inv_duplicate')}><Copy className="w-4 h-4" /></button>
                  {inv.is_deleted
                    ? <button onClick={() => act(inv.id, () => invoicingAPI.restoreInvoice(inv.id), t('inv_restoredSuccess'))} disabled={aLoading === inv.id} className="p-1.5 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-lg" title={t('inv_restore')}><RotateCcw className="w-4 h-4" /></button>
                    : <button onClick={() => act(inv.id, () => invoicingAPI.deleteInvoice(inv.id), t('inv_deletedSuccess'))} disabled={aLoading === inv.id} className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg" title={t('delete')}><Trash2 className="w-4 h-4" /></button>}
                </div></td>
              </tr>
            ))}</tbody></table></div>}

        {tp > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">{((page - 1) * ps) + 1} - {Math.min(page * ps, total)} {t('of')} {total}</p>
            <div className="flex items-center gap-1">
              <button onClick={() => fetch(page - 1)} disabled={page <= 1} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
              <span className="px-3 py-1 text-sm font-medium text-accent-500 dark:text-accent-400 bg-riadah-50 dark:bg-riadah-900/20 rounded-lg">{page} / {tp}</span>
              <button onClick={() => fetch(page + 1)} disabled={page >= tp} className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
            </div>
          </div>
        )}
      </div>

      {/* Create Modal */}
      {showCreate && <Modal title={t('inv_createTitle')} onClose={() => setShowCreate(false)} wide><form onSubmit={handleCreate} className="p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('inv_invoiceType')}</label>
            <select value={form.invoice_type} onChange={(e) => setForm({ ...form, invoice_type: e.target.value })} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm">
              {Object.entries(ITYPE_CLS).map(([k]) => <option key={k} value={k}>{t(itypeLabel(k))}</option>)}
            </select></div>
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('inv_customerSupplier')} <span className="text-red-500">*</span></label>
            <input value={form.customer} onChange={(e) => setForm({ ...form, customer: e.target.value })} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm" /></div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-2"><label className="text-sm font-medium text-gray-700 dark:text-gray-300">{t('inv_items')}</label>
            <button type="button" onClick={addItem} className="text-accent-500 hover:text-accent-600 text-xs font-medium flex items-center gap-1"><Plus className="w-3 h-3" /> {t('inv_addItem')}</button></div>
          <div className="space-y-2 max-h-60 overflow-y-auto">{form.items.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input value={item.description} onChange={(e) => upItem(idx, 'description', e.target.value)} placeholder={t('inv_itemDesc')} className="flex-1 min-w-0 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm" />
              <input type="number" value={item.quantity} onChange={(e) => upItem(idx, 'quantity', e.target.value)} className="w-20 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm" min="1" />
              <input type="number" value={item.unit_price} onChange={(e) => upItem(idx, 'unit_price', e.target.value)} className="w-28 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm" min="0" step="0.01" dir="ltr" />
              <button type="button" onClick={() => rmItem(idx)} className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"><X className="w-4 h-4" /></button>
            </div>))}</div>
        </div>
        <div className="grid grid-cols-3 gap-3 pt-2">
          <div><label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('inv_subtotal')}</label><p className="text-sm font-semibold text-gray-900 dark:text-gray-100" dir="ltr">{fmt(sub)}</p></div>
          <div><label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('inv_discountLabel')}</label>
            <input type="number" value={form.discount} onChange={(e) => setForm({ ...form, discount: Number(e.target.value) || 0 })} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-1.5 bg-white dark:bg-gray-700 dark:text-white text-sm" dir="ltr" min="0" step="0.01" /></div>
          <div><label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">{t('inv_vat15')}</label><p className="text-sm font-semibold text-gray-900 dark:text-gray-100" dir="ltr">{fmt(vat)}</p></div>
        </div>
        <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3 flex justify-between items-center">
          <span className="font-medium text-gray-700 dark:text-gray-300">{t('inv_grandTotal')}</span>
          <span className="text-lg font-bold text-gray-900 dark:text-gray-100" dir="ltr">{fmt(grand)}</span>
        </div>
        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={fLoading} className="flex-1 bg-riadah-500 hover:bg-riadah-600 text-white font-medium py-2.5 rounded-lg flex items-center justify-center gap-2 disabled:opacity-50 text-sm">
            {fLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('inv_creating')}</> : <><Save className="w-4 h-4" /> {t('inv_createInvoiceBtn')}</>}</button>
          <button type="button" onClick={() => setShowCreate(false)} className="px-6 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 text-sm">{t('cancel')}</button>
        </div>
      </form></Modal>}

      {/* Detail Modal */}
      {showDetail && detailData && <Modal title={`${t('inv_detailTitle')} ${detailData.invoice_number}`} onClose={() => setShowDetail(null)} wide><div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[[t('inv_detailType'), badge(ITYPE_CLS, itypeLabel, detailData.invoice_type, t)], [t('inv_detailCustomer'), detailData.customer_name || '—'], [t('inv_detailIssueDate'), detailData.issue_date], [t('inv_detailDueDate'), detailData.due_date], [t('inv_detailTotal'), fmt(detailData.total_amount)], [t('inv_detailTax'), fmt(detailData.vat_amount)], [t('inv_detailPayStatus'), badge(PSTS_CLS, pstsLabel, detailData.payment_status, t)], [t('inv_detailStatus'), badge(STS_CLS, stsLabel, detailData.status, t)]].map(([label, value], i) => (
            <div key={i} className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-2.5"><p className="text-xs text-gray-500 dark:text-gray-400 mb-0.5">{label}</p><p className="text-sm font-medium text-gray-900 dark:text-gray-100">{value}</p></div>
          ))}
        </div>
        {detailData.items?.length > 0 && <div><h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">{t('inv_detailItems')}</h4>
          <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700"><table className="w-full text-sm"><thead><tr className="bg-gray-50 dark:bg-gray-800/70"><th className="text-right px-3 py-2 text-xs font-medium text-gray-500">{t('inv_itemDesc')}</th><th className="text-right px-3 py-2 text-xs font-medium text-gray-500">{t('inv_detailQty')}</th><th className="text-right px-3 py-2 text-xs font-medium text-gray-500">{t('inv_detailPrice')}</th><th className="text-right px-3 py-2 text-xs font-medium text-gray-500">{t('inv_detailItemTotal')}</th></tr></thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">{detailData.items.map((it, i) => <tr key={i}><td className="px-3 py-2">{it.description}</td><td className="px-3 py-2" dir="ltr">{it.quantity}</td><td className="px-3 py-2" dir="ltr">{fmt(it.unit_price)}</td><td className="px-3 py-2 font-medium" dir="ltr">{fmt(it.quantity * it.unit_price)}</td></tr>)}</tbody></table></div></div>}
        {detailData.payments?.length > 0 && <div><h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">{t('inv_detailPayments')}</h4>
          <div className="space-y-1">{detailData.payments.map((p, i) => <div key={i} className="flex justify-between items-center bg-green-50 dark:bg-green-900/10 rounded-lg px-3 py-2 text-sm"><span className="text-gray-700 dark:text-gray-300">{p.payment_number} — {p.payment_method}</span><span className="font-semibold text-green-700 dark:text-green-400" dir="ltr">{fmt(p.amount)}</span></div>)}</div></div>}
        {detailData.reminders?.length > 0 && <div><h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">{t('inv_detailReminders')}</h4>
          <div className="space-y-1">{detailData.reminders.map((r, i) => <div key={i} className="flex justify-between items-center bg-orange-50 dark:bg-orange-900/10 rounded-lg px-3 py-2 text-sm"><span className="text-gray-700 dark:text-gray-300">{r.reminder_type} — {r.sent_via}</span><span className="text-gray-500 text-xs">{r.sent_date}</span></div>)}</div></div>}
      </div></Modal>}
    </div>
  );
}

/* ===== TAB 2 — PAYMENTS ===== */
function PaymentsTab() {
  const { t, locale } = useI18n();
  const nl = locale === 'ar' ? 'ar-SA' : 'en-US';
  const fmt = (v) => Number(v || 0).toLocaleString(nl, { minimumFractionDigits: 2 });
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [selInv, setSelInv] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [pf, setPf] = useState({ invoice: '', amount: '', payment_method: 'cash', reference: '' });
  const [pLoading, setPLoading] = useState(false);
  const [delConf, setDelConf] = useState(null);
  const [delLoading, setDelLoading] = useState(false);

  const pstsLabel = (k) => ({ paid: 'inv_payStatusPaid', unpaid: 'inv_payStatusUnpaid', partial: 'inv_payStatusPartial' })[k] || k;

  const payAbortRef = useRef(null);
  useEffect(() => {
    payAbortRef.current?.abort();
    const c = new AbortController();
    payAbortRef.current = c;
    (async () => { setLoading(true); try { const r = await invoicingAPI.getInvoices({ page_size: 200, signal: c.signal }); if (!c.signal.aborted) setInvoices(r.data.results || r.data); } catch (e) { if (!e.name?.includes('Abort') && !e.code === 'ERR_CANCELED') toast.error(t('inv_loadInvoicesFailed')); } finally { if (!c.signal.aborted) setLoading(false); } })();
    return () => c.abort();
  }, []);

  const loadPay = async (id) => { try { const r = await invoicingAPI.getPayments(id); setPayments(r.data.results || (Array.isArray(r.data) ? r.data : [])); } catch { toast.error(t('inv_payLoadFailed')); } };
  const sel = (inv) => { setSelInv(inv); loadPay(inv.id); };

  const handleAdd = async (e) => {
    e.preventDefault(); if (!pf.invoice || !pf.amount) { toast.error(t('inv_fillFields')); return; }
    setPLoading(true);
    try { await invoicingAPI.createPayment(pf.invoice, { amount: Number(pf.amount), payment_method: pf.payment_method, reference: pf.reference }); toast.success(t('inv_addPaySuccess')); setShowAdd(false); setPf({ invoice: '', amount: '', payment_method: 'cash', reference: '' }); if (selInv) loadPay(selInv.id); }
    catch (err) { toast.error(err.response?.data?.error || t('inv_addPayFailed')); } finally { setPLoading(false); }
  };

  const handleDel = async () => {
    if (!delConf) return; setDelLoading(true);
    try { await invoicingAPI.deletePayment(selInv.id, delConf.id); toast.success(t('inv_deletedSuccess')); setDelConf(null); loadPay(selInv.id); } catch { toast.error(t('inv_deletePayFailed')); } finally { setDelLoading(false); }
  };

  const methods = { cash: t('inv_methodCash'), bank_transfer: t('inv_methodBank'), card: t('inv_methodCard'), check: t('inv_methodCheck') };
  const payThs = [t('inv_thPayNo'), t('inv_thInvoiceNo2'), t('inv_thAmount2'), t('inv_thPayMethod'), t('inv_thDate'), t('inv_thRef'), t('inv_thActions')];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-gray-500 dark:text-gray-400">{t('inv_selectInvoiceView')}</p>
        {selInv && <button onClick={() => setShowAdd(true)} className="bg-riadah-500 hover:bg-riadah-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-medium"><Plus className="w-4 h-4" /> {t('inv_addPayment')}</button>}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden max-h-[500px]">
          <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700"><div className="relative"><Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" /><input placeholder={t('search')} className="w-full pr-9 pl-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 dark:text-white text-sm" /></div></div>
          {loading ? <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-accent-500" /></div>
            : <div className="overflow-y-auto max-h-[420px]">{invoices.map((inv) => (
              <button key={inv.id} onClick={() => sel(inv)} className={`w-full text-right px-4 py-3 border-b border-gray-100 dark:border-gray-700/50 transition-colors ${selInv?.id === inv.id ? 'bg-riadah-50 dark:bg-riadah-900/20 border-r-4 border-r-blue-600' : 'hover:bg-gray-50 dark:hover:bg-gray-700/30'}`}>
                <div className="flex justify-between items-center"><span className="font-mono text-sm font-semibold text-riadah-700 dark:text-accent-300">{inv.invoice_number}</span>{badge(PSTS_CLS, pstsLabel, inv.payment_status, t)}</div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">{inv.customer_name || inv.supplier_name}</p>
              </button>))}</div>}
        </div>
        <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
          {!selInv ? <div className="flex items-center justify-center py-20 text-gray-400"><CreditCard className="w-12 h-12 opacity-40 ml-3" /><p>{t('inv_selectInvoiceView')}</p></div>
            : payments.length === 0 ? <div className="flex items-center justify-center py-20 text-gray-400"><p>{t('inv_noPayments')}</p></div>
            : <div className="overflow-x-auto"><table className="w-full"><thead><tr className="bg-gray-50 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-700">{payThs.map((h) => <th key={h} className={IP}>{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">{payments.map((p) => (
                <tr key={p.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                  <td className="px-4 py-3 font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-300">{p.payment_number}</td>
                  <td className="px-4 py-3 text-sm">{p.invoice_number}</td>
                  <td className="px-4 py-3 text-sm font-semibold" dir="ltr">{fmt(p.amount)}</td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{methods[p.payment_method] || p.payment_method}</td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{p.payment_date}</td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{p.reference || '—'}</td>
                  <td className="px-4 py-3"><button onClick={() => setDelConf(p)} className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg"><Trash2 className="w-4 h-4" /></button></td>
                </tr>))}</tbody></table></div>}
        </div>
      </div>

      {/* Add Payment Modal */}
      {showAdd && <Modal title={t('inv_addPaymentTitle')} onClose={() => setShowAdd(false)}><form onSubmit={handleAdd} className="p-5 space-y-4">
        <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('invoicing')}</label>
          <select value={pf.invoice} onChange={(e) => setPf({ ...pf, invoice: e.target.value })} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm" required>
            <option value="">{t('inv_selectInvoice')}</option>{invoices.filter((i) => i.payment_status !== 'paid').map((i) => <option key={i.id} value={i.id}>{i.invoice_number} — {i.customer_name || i.supplier_name}</option>)}
          </select></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('inv_amountLabel')}</label>
            <input type="number" value={pf.amount} onChange={(e) => setPf({ ...pf, amount: e.target.value })} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm" dir="ltr" min="0" step="0.01" required /></div>
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('inv_paymentMethodLabel')}</label>
            <select value={pf.payment_method} onChange={(e) => setPf({ ...pf, payment_method: e.target.value })} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm">
              {Object.entries(methods).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select></div>
        </div>
        <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('inv_referenceLabel')}</label>
          <input value={pf.reference} onChange={(e) => setPf({ ...pf, reference: e.target.value })} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm" placeholder={t('inv_referenceOptional')} /></div>
        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={pLoading} className="flex-1 bg-riadah-500 hover:bg-riadah-600 text-white font-medium py-2.5 rounded-lg flex items-center justify-center gap-2 disabled:opacity-50 text-sm">
            {pLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('inv_adding')}</> : <><Save className="w-4 h-4" /> {t('inv_addPaymentBtn')}</>}</button>
          <button type="button" onClick={() => setShowAdd(false)} className="px-6 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 text-sm">{t('cancel')}</button>
        </div>
      </form></Modal>}

      {/* Delete Confirmation */}
      {delConf && <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="fixed inset-0 bg-black/50 dark:bg-black/70" onClick={() => setDelConf(null)} />
        <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-xl w-full max-w-sm p-6"><div className="text-center">
          <div className="w-14 h-14 mx-auto mb-3 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center"><AlertTriangle className="w-7 h-7 text-red-600 dark:text-red-400" /></div>
          <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-2">{t('inv_deleteConfirmTitle')}</h3>
          <p className="text-gray-600 dark:text-gray-300 mb-5">{t('inv_deletePayMsg')} <span className="font-semibold">{delConf.payment_number}</span>?</p>
          <div className="flex gap-3">
            <button onClick={handleDel} disabled={delLoading} className="flex-1 bg-red-600 hover:bg-red-700 text-white font-medium py-2.5 rounded-lg flex items-center justify-center gap-2 disabled:opacity-50 text-sm">
              {delLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('inv_deleting')}</> : <><Trash2 className="w-4 h-4" /> {t('delete')}</>}</button>
            <button onClick={() => setDelConf(null)} className="flex-1 px-4 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 text-sm">{t('cancel')}</button>
          </div>
        </div></div>
      </div>}
    </div>
  );
}

/* ===== TAB 3 — REMINDERS ===== */
function RemindersTab() {
  const { t } = useI18n();
  const [invoices, setInvoices] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [selInv, setSelInv] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [rf, setRf] = useState({ invoice: '', reminder_type: 'first', sent_via: 'email' });
  const [rLoading, setRLoading] = useState(false);

  const rTypes = { first: t('inv_reminderFirst'), second: t('inv_reminderSecond'), third: t('inv_reminderThird'), final: t('inv_reminderFinal') };
  const sVia = { email: t('inv_viaEmail'), sms: t('inv_viaSms'), whatsapp: t('inv_viaWhatsapp') };

  const remAbortRef = useRef(null);
  useEffect(() => {
    remAbortRef.current?.abort();
    const c = new AbortController();
    remAbortRef.current = c;
    (async () => { setLoading(true); try { const r = await invoicingAPI.getInvoices({ page_size: 200, payment_status: 'unpaid', signal: c.signal }); if (!c.signal.aborted) setInvoices(r.data.results || r.data); } catch (e) { if (!e.name?.includes('Abort') && !e.code === 'ERR_CANCELED') toast.error(t('inv_loadRemindersFailed')); } finally { if (!c.signal.aborted) setLoading(false); } })();
    return () => c.abort();
  }, []);

  const loadRem = async (id) => { try { const r = await invoicingAPI.getReminders(id); setReminders(r.data.results || (Array.isArray(r.data) ? r.data : [])); } catch { toast.error(t('inv_reminderLoadFailed')); } };
  const sel = (inv) => { setSelInv(inv); loadRem(inv.id); };

  const handleCreate = async (e) => {
    e.preventDefault(); if (!rf.invoice) { toast.error(t('inv_chooseInvoice')); return; }
    setRLoading(true);
    try { await invoicingAPI.createReminder(rf.invoice, { reminder_type: rf.reminder_type, sent_via: rf.sent_via }); toast.success(t('inv_reminderSent')); setShowAdd(false); setRf({ invoice: '', reminder_type: 'first', sent_via: 'email' }); if (selInv) loadRem(selInv.id); }
    catch (err) { toast.error(err.response?.data?.error || t('inv_reminderFailed')); } finally { setRLoading(false); }
  };

  const remThs = [t('inv_thInvoiceNo3'), t('inv_thReminderType'), t('inv_thSentVia'), t('inv_thSentDate'), t('inv_thStatus')];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-gray-500 dark:text-gray-400">{t('inv_selectInvoiceView')}</p>
        {selInv && <button onClick={() => setShowAdd(true)} className="bg-riadah-500 hover:bg-riadah-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-medium"><Plus className="w-4 h-4" /> {t('inv_createReminder')}</button>}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden max-h-[500px]">
          <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 font-medium text-sm text-gray-700 dark:text-gray-300">{t('inv_unpaidInvoices')}</div>
          {loading ? <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-accent-500" /></div>
            : <div className="overflow-y-auto max-h-[440px]">{invoices.map((inv) => (
              <button key={inv.id} onClick={() => sel(inv)} className={`w-full text-right px-4 py-3 border-b border-gray-100 dark:border-gray-700/50 transition-colors ${selInv?.id === inv.id ? 'bg-riadah-50 dark:bg-riadah-900/20 border-r-4 border-r-blue-600' : 'hover:bg-gray-50 dark:hover:bg-gray-700/30'}`}>
                <div className="flex justify-between items-center"><span className="font-mono text-sm font-semibold text-riadah-700 dark:text-accent-300">{inv.invoice_number}</span><span className="text-xs text-gray-500" dir="ltr">{inv.due_date}</span></div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 truncate">{inv.customer_name || inv.supplier_name}</p>
              </button>))}</div>}
        </div>
        <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
          {!selInv ? <div className="flex items-center justify-center py-20 text-gray-400"><Bell className="w-12 h-12 opacity-40 ml-3" /><p>{t('inv_selectInvoiceView')}</p></div>
            : reminders.length === 0 ? <div className="flex items-center justify-center py-20 text-gray-400"><p>{t('inv_noReminders')}</p></div>
            : <div className="overflow-x-auto"><table className="w-full"><thead><tr className="bg-gray-50 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-700">{remThs.map((h) => <th key={h} className={IP}>{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">{reminders.map((r, i) => (
                <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-700/30">
                  <td className="px-4 py-3 font-mono text-sm font-semibold text-riadah-700 dark:text-accent-300">{r.invoice_number}</td>
                  <td className="px-4 py-3 text-sm">{rTypes[r.reminder_type] || r.reminder_type}</td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{sVia[r.sent_via] || r.sent_via}</td>
                  <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{r.sent_date}</td>
                  <td className="px-4 py-3"><span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${r.status === 'sent' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'}`}>{r.status === 'sent' ? t('inv_reminderSentStatus') : t('inv_reminderPending')}</span></td>
                </tr>))}</tbody></table></div>}
        </div>
      </div>

      {/* Create Reminder Modal */}
      {showAdd && <Modal title={t('inv_createReminderTitle')} onClose={() => setShowAdd(false)}><form onSubmit={handleCreate} className="p-5 space-y-4">
        <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('invoicing')}</label>
          <select value={rf.invoice} onChange={(e) => setRf({ ...rf, invoice: e.target.value })} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm" required>
            <option value="">{t('inv_reminderSelectInvoice')}</option>{invoices.map((i) => <option key={i.id} value={i.id}>{i.invoice_number} — {i.customer_name || i.supplier_name}</option>)}
          </select></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('inv_reminderType')}</label>
            <select value={rf.reminder_type} onChange={(e) => setRf({ ...rf, reminder_type: e.target.value })} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm">
              {Object.entries(rTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select></div>
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('inv_sentVia')}</label>
            <select value={rf.sent_via} onChange={(e) => setRf({ ...rf, sent_via: e.target.value })} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 bg-white dark:bg-gray-700 dark:text-white text-sm">
              {Object.entries(sVia).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select></div>
        </div>
        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={rLoading} className="flex-1 bg-riadah-500 hover:bg-riadah-600 text-white font-medium py-2.5 rounded-lg flex items-center justify-center gap-2 disabled:opacity-50 text-sm">
            {rLoading ? <><Loader2 className="w-4 h-4 animate-spin" /> {t('inv_sending')}</> : <><Send className="w-4 h-4" /> {t('inv_sendReminder')}</>}</button>
          <button type="button" onClick={() => setShowAdd(false)} className="px-6 py-2.5 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 text-sm">{t('cancel')}</button>
        </div>
      </form></Modal>}
    </div>
  );
}

/* ===== SHARED MODAL ===== */
function Modal({ title, onClose, wide, children }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50 dark:bg-black/70" onClick={onClose} />
      <div className={`relative bg-white dark:bg-gray-800 rounded-2xl shadow-xl dark:shadow-gray-900/50 w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto`}>
        <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800 z-10 rounded-t-2xl">
          <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{title}</h3>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"><X className="w-5 h-5 text-gray-500 dark:text-gray-400" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}