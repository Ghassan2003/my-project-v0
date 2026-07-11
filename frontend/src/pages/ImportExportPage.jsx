/**
 * Import/Export Management page - Operations module.
 * Manage import orders, export orders, and customs declarations.
 * Supports dark mode and i18n.
 */

import { useState, useEffect } from 'react';
import { importExportAPI } from '../api';
import toast from 'react-hot-toast';
import {
  Search, Plus, X, Eye, Check, Ban, Edit2, Trash2,
  Download, Upload, FileCheck, DollarSign, RefreshCw, Truck, Ship,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../context/AuthContext';

const SC = {
  draft: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  pending: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  approved: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  rejected: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  in_transit: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  delivered: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  cancelled: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  customs_pending: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  customs_cleared: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  customs_hold: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  shipped: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  processing: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  completed: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
};
const SK = {
  draft: 'impexp_sl_draft', pending: 'impexp_sl_pending', approved: 'impexp_sl_approved', rejected: 'impexp_sl_rejected',
  in_transit: 'impexp_sl_in_transit', delivered: 'impexp_sl_delivered', cancelled: 'impexp_sl_cancelled',
  customs_pending: 'impexp_sl_customs_pending', customs_cleared: 'impexp_sl_customs_cleared', customs_hold: 'impexp_sl_customs_hold',
  shipped: 'impexp_sl_shipped', processing: 'impexp_sl_processing', completed: 'impexp_sl_completed',
};

const TABS = [
  { id: 'imports', nameKey: 'impexp_tab_imports', icon: Download },
  { id: 'exports', nameKey: 'impexp_tab_exports', icon: Upload },
  { id: 'customs', nameKey: 'impexp_tab_customs', icon: FileCheck },
];
const STATS = [
  { key: 'total_imports', labelKey: 'impexp_stat_imports', icon: Download, color: 'from-blue-500 to-blue-600' },
  { key: 'total_exports', labelKey: 'impexp_stat_exports', icon: Upload, color: 'from-emerald-500 to-emerald-600' },
  { key: 'customs_pending', labelKey: 'impexp_stat_pending', icon: FileCheck, color: 'from-amber-500 to-amber-600' },
  { key: 'total_value', labelKey: 'impexp_stat_total_value', icon: DollarSign, color: 'from-purple-500 to-purple-600' },
];
const Sp = () => (<svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>);

export default function ImportExportPage() {
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const nl = locale === 'ar' ? 'ar-SA' : 'en-US';
  const fm = (v) => Number(v || 0).toLocaleString(nl, { minimumFractionDigits: 2 });

  const [tab, setTab] = useState('imports');
  const [ld, setLd] = useState(false);
  const [sv, setSv] = useState(false);
  const [stats, setStats] = useState({});
  const [imports, setImports] = useState([]);
  const [exports, setExports] = useState([]);
  const [customs, setCustoms] = useState([]);
  const [search, setSearch] = useState('');
  const [sFilter, setSFilter] = useState('');

  const [modals, setModals] = useState({ imp: false, exp: false, status: false });
  const [selRec, setSelRec] = useState(null);
  const [impForm, setImpForm] = useState({ supplier: '', port: '', country: '', total_amount: '', expected_arrival: '' });
  const [expForm, setExpForm] = useState({ customer: '', destination_country: '', total_amount: '', ship_date: '' });
  const [newStatus, setNewStatus] = useState('');

  const isAdmin = user?.role === 'admin';
  const ic = 'w-full px-3 py-2.5 border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none';
  const badge = (s) => `px-2.5 py-1 rounded-full text-xs font-medium ${SC[s] || ''}`;
  const Th = ({ children }) => <th className="px-4 py-3 text-right font-medium">{children}</th>;

  useEffect(() => {
    if (process.env.NODE_ENV !== 'development') return;
    (async () => { try { setStats((await importExportAPI.getStats()).data); } catch (error) { console.error('Error:', error); } })();
  }, []);

  useEffect(() => {
    const fetchTab = async () => {
      setLd(true);
      try {
        if (tab === 'imports') setImports((await importExportAPI.getImportOrders({ search, status: sFilter })).data.results || []);
        else if (tab === 'exports') setExports((await importExportAPI.getExportOrders({ search, status: sFilter })).data.results || []);
        else setCustoms((await importExportAPI.getCustomsDeclarations({ search, status: sFilter })).data.results || []);
      } catch { toast.error(t('impexp_error_loading')); } finally { setLd(false); }
    };
    fetchTab();
  }, [tab, search, sFilter]);

  const hCreateImport = async (e) => { e.preventDefault(); setSv(true); try { await importExportAPI.createImportOrder({ ...impForm, total_amount: +impForm.total_amount }); toast.success(t('impexp_import_created')); setModals({ ...modals, imp: false }); setImpForm({ supplier: '', port: '', country: '', total_amount: '', expected_arrival: '' }); } catch (err) { toast.error(err.response?.data?.non_field_errors?.[0] || t('error')); } finally { setSv(false); } };
  const hCreateExport = async (e) => { e.preventDefault(); setSv(true); try { await importExportAPI.createExportOrder({ ...expForm, total_amount: +expForm.total_amount }); toast.success(t('impexp_export_created')); setModals({ ...modals, exp: false }); setExpForm({ customer: '', destination_country: '', total_amount: '', ship_date: '' }); } catch (err) { toast.error(err.response?.data?.non_field_errors?.[0] || t('error')); } finally { setSv(false); } };
  const hChangeStatus = async (e) => { e.preventDefault(); if (!selRec) return; setSv(true); try { const statusData = { status: newStatus }; if (selRec._type === 'imports') { await importExportAPI.changeImportStatus(selRec.id, statusData); } else if (selRec._type === 'exports') { await importExportAPI.changeExportStatus(selRec.id, statusData); } else { await importExportAPI.changeCustomsStatus(selRec.id, statusData); } toast.success(t('impexp_status_updated')); setModals({ ...modals, status: false }); } catch (err) { toast.error(err.response?.data?.error || t('error')); } finally { setSv(false); } };
  const hDeleteImport = async (id) => { if (!confirm(t('impexp_confirm_delete_import'))) return; try { await importExportAPI.changeImportStatus(id, { status: 'cancelled' }); toast.success(t('impexp_deleted')); setImports((prev) => prev.filter(i => i.id !== id)); } catch { toast.error(t('impexp_error_delete')); } };
  const hDeleteExport = async (id) => { if (!confirm(t('impexp_confirm_delete_export'))) return; try { await importExportAPI.changeExportStatus(id, { status: 'cancelled' }); toast.success(t('impexp_deleted')); setExports((prev) => prev.filter(ex => ex.id !== id)); } catch { toast.error(t('impexp_error_delete')); } };

  const openStatusModal = (rec, currentStatus, type) => {
    setSelRec({ ...rec, _type: type });
    setNewStatus(currentStatus);
    setModals({ ...modals, status: true });
  };

  const Modal = ({ k, title, children }) => modals[k] && (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b dark:border-gray-700">
          <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{title}</h3>
          <button onClick={() => setModals({ ...modals, [k]: false })} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-1"><X className="w-5 h-5" /></button>
        </div>
        {children}
      </div>
    </div>
  );
  const Btn = ({ onClick, disabled, children, cls = 'bg-blue-600 hover:bg-blue-700', full = true }) => (
    <button type={full ? 'submit' : 'button'} onClick={onClick} disabled={disabled || sv}
      className={`${full ? 'flex-1' : ''} px-4 py-2.5 ${cls} text-white rounded-lg transition-colors disabled:opacity-50 font-medium text-sm`}>
      {sv && full ? <span className="flex items-center justify-center gap-2"><Sp /> {t('impexp_processing')}</span> : children}
    </button>
  );
  const CancelBtn = ({ k }) => <Btn full={false} onClick={() => setModals({ ...modals, [k]: false })} cls="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600">{t('impexp_cancel')}</Btn>;

  const getStatusOptions = (type) => {
    if (type === 'imports') return ['draft', 'pending', 'approved', 'customs_pending', 'in_transit', 'delivered', 'cancelled'];
    if (type === 'exports') return ['draft', 'pending', 'approved', 'shipped', 'delivered', 'cancelled'];
    return ['pending', 'customs_pending', 'customs_cleared', 'customs_hold', 'completed'];
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('impexp_title')}</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">{t('impexp_desc')}</p>
        </div>
        <div className="flex gap-2">
          {tab === 'imports' && isAdmin && <button onClick={() => setModals({ ...modals, imp: true })} className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm text-sm"><Plus className="w-4 h-4" /> {t('impexp_new_import')}</button>}
          {tab === 'exports' && isAdmin && <button onClick={() => setModals({ ...modals, exp: true })} className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors shadow-sm text-sm"><Plus className="w-4 h-4" /> {t('impexp_new_export')}</button>}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {STATS.map(({ key, labelKey, icon: I, color }) => (
          <div key={key} className="relative overflow-hidden bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
            <div className={`absolute top-0 ${locale === 'ar' ? 'left-0' : 'right-0'} w-20 h-20 bg-gradient-to-br ${color} opacity-10 rounded-bl-full`} />
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-lg bg-gradient-to-br ${color} text-white`}><I className="w-5 h-5" /></div>
              <div><p className="text-xs text-gray-500 dark:text-gray-400">{t(labelKey)}</p><p className="text-lg font-bold text-gray-900 dark:text-gray-100">{key === 'total_value' ? fm(stats[key]) : (stats[key] || '-')}</p></div>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-white dark:bg-gray-800 rounded-xl p-1.5 shadow-sm border border-gray-100 dark:border-gray-700">
        {TABS.map(tb => { const I = tb.icon; return <button key={tb.id} onClick={() => setTab(tb.id)} className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${tab === tb.id ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/50'}`}><I className="w-4 h-4" /> {t(tb.nameKey)}</button>; })}
      </div>

      {/* Search & Filter */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input type="text" placeholder={t('search')} value={search} onChange={e => setSearch(e.target.value)} className="w-full pr-10 pl-4 py-2.5 border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none" />
          </div>
          <select value={sFilter} onChange={e => setSFilter(e.target.value)} className={`${ic} bg-white dark:bg-gray-700`}>
            <option value="">{t('impexp_all_statuses')}</option>
            {(tab === 'imports' ? ['draft','pending','approved','customs_pending','in_transit','delivered','cancelled'] : tab === 'exports' ? ['draft','pending','approved','shipped','delivered','cancelled'] : ['pending','customs_pending','customs_cleared','customs_hold','completed']).map(s => <option key={s} value={s}>{t(SK[s])}</option>)}
          </select>
        </div>
      </div>

      {/* ─── Imports Tab ─── */}
      {tab === 'imports' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
          {ld ? <div className="p-12 text-center text-gray-400 flex items-center justify-center gap-2"><Sp /> {t('impexp_loading')}</div> : imports.length === 0 ? <div className="p-12 text-center"><Download className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" /><p className="text-gray-500">{t('impexp_no_imports')}</p></div> : (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
                <Th>{t('impexp_th_order_number')}</Th><Th>{t('impexp_th_supplier')}</Th><Th>{t('impexp_th_port')}</Th><Th>{t('impexp_th_country')}</Th><Th>{t('impexp_th_status')}</Th><Th>{t('impexp_th_total_amount')}</Th><Th>{t('impexp_th_duties')}</Th><Th>{t('impexp_th_landed_cost')}</Th><Th>{t('impexp_th_expected_arrival')}</Th><Th>{t('impexp_th_actions')}</Th>
              </tr></thead>
              <tbody>{imports.map(i => (
                <tr key={i.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                  <td className="px-4 py-3 font-mono text-gray-500">{i.order_number}</td>
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{i.supplier}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{i.port}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{i.country}</td>
                  <td className="px-4 py-3"><span className={badge(i.status)}>{t(SK[i.status])}</span></td>
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{fm(i.total_amount)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{fm(i.duties)}</td>
                  <td className="px-4 py-3 text-blue-600 dark:text-blue-400 font-bold">{fm(i.landed_cost)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{i.expected_arrival || '-'}</td>
                  <td className="px-4 py-3"><div className="flex gap-1">
                    <button onClick={() => openStatusModal(i, i.status, 'imports')} className="text-blue-600 dark:text-blue-400 p-1.5 rounded hover:bg-blue-50 dark:hover:bg-blue-900/20" title={t('impexp_change_status')}><Edit2 className="w-4 h-4" /></button>
                    {isAdmin && <button onClick={() => hDeleteImport(i.id)} className="text-red-600 dark:text-red-400 p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-900/20" title={t('delete')}><Trash2 className="w-4 h-4" /></button>}
                  </div></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      )}

      {/* ─── Exports Tab ─── */}
      {tab === 'exports' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
          {ld ? <div className="p-12 text-center text-gray-400 flex items-center justify-center gap-2"><Sp /> {t('impexp_loading')}</div> : exports.length === 0 ? <div className="p-12 text-center"><Upload className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" /><p className="text-gray-500">{t('impexp_no_exports')}</p></div> : (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
                <Th>{t('impexp_th_order_number')}</Th><Th>{t('impexp_th_customer')}</Th><Th>{t('impexp_th_destination')}</Th><Th>{t('impexp_th_status')}</Th><Th>{t('impexp_th_total_amount')}</Th><Th>{t('impexp_th_ship_date')}</Th><Th>{t('impexp_th_actions')}</Th>
              </tr></thead>
              <tbody>{exports.map(ex => (
                <tr key={ex.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                  <td className="px-4 py-3 font-mono text-gray-500">{ex.order_number}</td>
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{ex.customer}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{ex.destination_country}</td>
                  <td className="px-4 py-3"><span className={badge(ex.status)}>{t(SK[ex.status])}</span></td>
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{fm(ex.total_amount)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{ex.ship_date || '-'}</td>
                  <td className="px-4 py-3"><div className="flex gap-1">
                    <button onClick={() => openStatusModal(ex, ex.status, 'exports')} className="text-blue-600 dark:text-blue-400 p-1.5 rounded hover:bg-blue-50 dark:hover:bg-blue-900/20" title={t('impexp_change_status')}><Edit2 className="w-4 h-4" /></button>
                    {isAdmin && <button onClick={() => hDeleteExport(ex.id)} className="text-red-600 dark:text-red-400 p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-900/20" title={t('delete')}><Trash2 className="w-4 h-4" /></button>}
                  </div></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      )}

      {/* ─── Customs Tab ─── */}
      {tab === 'customs' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
          {ld ? <div className="p-12 text-center text-gray-400 flex items-center justify-center gap-2"><Sp /> {t('impexp_loading')}</div> : customs.length === 0 ? <div className="p-12 text-center"><FileCheck className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" /><p className="text-gray-500">{t('impexp_no_customs')}</p></div> : (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
                <Th>{t('impexp_th_declaration_number')}</Th><Th>{t('impexp_th_type')}</Th><Th>{t('impexp_th_status')}</Th><Th>{t('impexp_th_declared_value')}</Th><Th>{t('impexp_th_duties')}</Th><Th>{t('impexp_th_taxes')}</Th><Th>{t('impexp_th_submitted_date')}</Th>
              </tr></thead>
              <tbody>{customs.map(c => (
                <tr key={c.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                  <td className="px-4 py-3 font-mono text-gray-500">{c.declaration_number}</td>
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{c.type === 'import' ? t('impexp_type_import') : t('impexp_type_export')}</td>
                  <td className="px-4 py-3"><span className={badge(c.status)}>{t(SK[c.status])}</span></td>
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{fm(c.declared_value)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{fm(c.duties)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{fm(c.taxes)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{c.submitted_date || '-'}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      )}

      {/* ─── Modals ─── */}
      <Modal k="imp" title={t('impexp_create_import_title')}><form onSubmit={hCreateImport} className="p-5 space-y-4">
        <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('impexp_fld_supplier')}</label><input type="text" value={impForm.supplier} onChange={e => setImpForm({ ...impForm, supplier: e.target.value })} required placeholder={t('impexp_ph_supplier')} className={ic} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('impexp_fld_port')}</label><input type="text" value={impForm.port} onChange={e => setImpForm({ ...impForm, port: e.target.value })} required placeholder={t('impexp_ph_port')} className={ic} /></div>
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('impexp_fld_country')}</label><input type="text" value={impForm.country} onChange={e => setImpForm({ ...impForm, country: e.target.value })} required placeholder={t('impexp_ph_country')} className={ic} /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('impexp_fld_total_amount')}</label><input type="number" step="0.01" value={impForm.total_amount} onChange={e => setImpForm({ ...impForm, total_amount: e.target.value })} required placeholder="0.00" className={ic} /></div>
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('impexp_fld_expected_arrival')}</label><input type="date" value={impForm.expected_arrival} onChange={e => setImpForm({ ...impForm, expected_arrival: e.target.value })} required className={ic} /></div>
        </div>
        <div className="flex gap-3 pt-2"><Btn>{t('impexp_create')}</Btn><CancelBtn k="imp" /></div>
      </form></Modal>

      <Modal k="exp" title={t('impexp_create_export_title')}><form onSubmit={hCreateExport} className="p-5 space-y-4">
        <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('impexp_fld_customer')}</label><input type="text" value={expForm.customer} onChange={e => setExpForm({ ...expForm, customer: e.target.value })} required placeholder={t('impexp_ph_customer')} className={ic} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('impexp_fld_destination')}</label><input type="text" value={expForm.destination_country} onChange={e => setExpForm({ ...expForm, destination_country: e.target.value })} required placeholder={t('impexp_ph_destination')} className={ic} /></div>
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('impexp_fld_total_amount')}</label><input type="number" step="0.01" value={expForm.total_amount} onChange={e => setExpForm({ ...expForm, total_amount: e.target.value })} required placeholder="0.00" className={ic} /></div>
        </div>
        <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('impexp_fld_ship_date')}</label><input type="date" value={expForm.ship_date} onChange={e => setExpForm({ ...expForm, ship_date: e.target.value })} required className={ic} /></div>
        <div className="flex gap-3 pt-2"><Btn cls="bg-emerald-600 hover:bg-emerald-700">{t('impexp_create')}</Btn><CancelBtn k="exp" /></div>
      </form></Modal>

      <Modal k="status" title={`${t('impexp_change_status')}: ${selRec?.order_number || selRec?.declaration_number || ''}`}><form onSubmit={hChangeStatus} className="p-5 space-y-4">
        <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('impexp_current_status')}</label><div className="mt-1"><span className={badge(selRec?.status)}>{t(SK[selRec?.status])}</span></div></div>
        <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('impexp_new_status')}</label>
          <select value={newStatus} onChange={e => setNewStatus(e.target.value)} required className={`${ic} bg-white dark:bg-gray-700`}>
            {getStatusOptions(selRec?._type).map(s => <option key={s} value={s}>{t(SK[s])}</option>)}
          </select>
        </div>
        <div className="flex gap-3 pt-2"><Btn>{t('impexp_update')}</Btn><CancelBtn k="status" /></div>
      </form></Modal>
    </div>
  );
}
