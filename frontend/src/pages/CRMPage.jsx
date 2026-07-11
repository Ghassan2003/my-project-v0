/**
 * CRM Management page - Sales module.
 * Manage contacts, leads, customer segments, and campaigns.
 * Supports dark mode and i18n.
 */

import { useState, useEffect } from 'react';
import { crmAPI } from '../api';
import toast from 'react-hot-toast';
import {
  Search, Plus, X, Eye, Check, Ban, Download,
  Users, Target, Trophy, Megaphone, PieChart,
  Phone, Mail, Building2, ArrowRight,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../context/AuthContext';

const SC = {
  active: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  inactive: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  pending: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
  qualified: 'bg-accent-50 text-accent-700 dark:bg-accent-900/30 dark:text-accent-400',
  proposal: 'bg-accent-50 text-accent-700 dark:bg-accent-900/30 dark:text-accent-400',
  negotiation: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
  won: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  lost: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  draft: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  running: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
  completed: 'bg-accent-50 text-accent-700 dark:bg-accent-900/30 dark:text-accent-400',
  cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
};
const SL = {
  active: 'active', inactive: 'inactive', pending: 'crm_sl_pending', qualified: 'crm_sl_qualified',
  proposal: 'crm_sl_proposal', negotiation: 'crm_sl_negotiation', won: 'crm_sl_won', lost: 'crm_sl_lost',
  draft: 'crm_sl_draft', running: 'crm_sl_running', completed: 'crm_sl_completed', cancelled: 'crm_sl_cancelled',
};

const TABS = [
  { id: 'contacts', nk: 'crm_tabContacts', icon: Users },
  { id: 'leads', nk: 'crm_tabLeads', icon: Target },
  { id: 'segments', nk: 'crm_tabSegments', icon: PieChart },
  { id: 'campaigns', nk: 'crm_tabCampaigns', icon: Megaphone },
];
const STATS = [
  { key: 'total_contacts', lk: 'crm_tabContacts', icon: Users, color: 'from-accent-500 to-accent-600' },
  { key: 'active_leads', lk: 'crm_statActiveLeads', icon: Target, color: 'from-emerald-500 to-emerald-600' },
  { key: 'won_deals', lk: 'crm_statWonDeals', icon: Trophy, color: 'from-amber-500 to-amber-600' },
  { key: 'active_campaigns', lk: 'crm_statActiveCampaigns', icon: Megaphone, color: 'from-accent-500 to-accent-600' },
];
const Sp = () => (<svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>);

export default function CRMPage() {
  const { user } = useAuth();
  const { locale, t } = useI18n();
  const nl = locale === 'ar' ? 'ar-SA' : 'en-US';
  const fm = (v) => Number(v || 0).toLocaleString(nl, { minimumFractionDigits: 2 });

  const [tab, setTab] = useState('contacts');
  const [ld, setLd] = useState(false);
  const [sv, setSv] = useState(false);
  const [stats, setStats] = useState({});
  const [contacts, setContacts] = useState([]);
  const [leads, setLeads] = useState([]);
  const [segments, setSegments] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [search, setSearch] = useState('');
  const [sFilter, setSFilter] = useState('');

  const [modals, setModals] = useState({ contact: false, lead: false, campaign: false });
  const [cForm, setCForm] = useState({ name: '', email: '', phone: '', company: '', source: '' });
  const [lForm, setLForm] = useState({ title: '', contact: '', value: '', probability: '', stage: '' });
  const [campForm, setCampForm] = useState({ name: '', type: '', budget: '', start_date: '', end_date: '' });

  const isAdmin = user?.role === 'admin';
  const ic = 'w-full px-3 py-2.5 border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-transparent outline-none';
  const badge = (s) => `px-2.5 py-1 rounded-full text-xs font-medium ${SC[s] || ''}`;
  const Th = ({ children }) => <th className="px-4 py-3 text-right font-medium">{children}</th>;

  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      (async () => { try { setStats((await crmAPI.getStats()).data); } catch (error) { if (process.env.NODE_ENV === 'development') { console.error('Error:', error); } } })();
    }
  }, []);

  useEffect(() => {
    if (tab === 'contacts') {
      (async () => {
        setLd(true); try { setContacts((await crmAPI.getContacts({ search, status: sFilter })).data.results || []); }
        catch { toast.error(t('crm_errLoadContacts')); } finally { setLd(false); }
      })();
    }
    if (tab === 'leads') {
      (async () => {
        setLd(true); try { setLeads((await crmAPI.getLeads({ search, status: sFilter })).data.results || []); }
        catch { toast.error(t('crm_errLoadLeads')); } finally { setLd(false); }
      })();
    }
    if (tab === 'segments') {
      (async () => {
        setLd(true); try { setSegments((await crmAPI.getSegments({ search })).data.results || []); }
        catch { toast.error(t('crm_errLoadSegments')); } finally { setLd(false); }
      })();
    }
    if (tab === 'campaigns') {
      (async () => {
        setLd(true); try { setCampaigns((await crmAPI.getCampaigns({ search, status: sFilter })).data.results || []); }
        catch { toast.error(t('crm_errLoadCampaigns')); } finally { setLd(false); }
      })();
    }
  }, [tab, search, sFilter]);

  const hCreateContact = async (e) => {
    e.preventDefault(); setSv(true);
    try {
      await crmAPI.createContact(cForm);
      toast.success(t('crm_contactCreated'));
      setModals({ ...modals, contact: false });
      setCForm({ name: '', email: '', phone: '', company: '', source: '' });
    } catch (err) { toast.error(err.response?.data?.non_field_errors?.[0] || t('error')); }
    finally { setSv(false); }
  };

  const hCreateLead = async (e) => {
    e.preventDefault(); setSv(true);
    try {
      await crmAPI.createLead({ ...lForm, value: +lForm.value, probability: +lForm.probability, contact: +lForm.contact });
      toast.success(t('crm_leadCreated'));
      setModals({ ...modals, lead: false });
      setLForm({ title: '', contact: '', value: '', probability: '', stage: '' });
    } catch (err) { toast.error(err.response?.data?.non_field_errors?.[0] || t('error')); }
    finally { setSv(false); }
  };

  const hCreateCampaign = async (e) => {
    e.preventDefault(); setSv(true);
    try {
      await crmAPI.createCampaign({ ...campForm, budget: +campForm.budget });
      toast.success(t('crm_campaignCreated'));
      setModals({ ...modals, campaign: false });
      setCampForm({ name: '', type: '', budget: '', start_date: '', end_date: '' });
    } catch (err) { toast.error(err.response?.data?.non_field_errors?.[0] || t('error')); }
    finally { setSv(false); }
  };

  const hChangeLeadStatus = async (id, status) => {
    try { await crmAPI.changeLeadStatus(id, { status }); toast.success(t('crm_statusChanged')); }
    catch { toast.error(t('crm_errChangeStatus')); }
  };

  const hChangeCampaignStatus = async (id, status) => {
    try { await crmAPI.changeCampaignStatus(id, { status }); toast.success(t('crm_campaignStatusChanged')); }
    catch { toast.error(t('crm_errChangeStatus')); }
  };

  const hExport = async () => {
    try {
      const r = await crmAPI.export();
      const u = window.URL.createObjectURL(new Blob([r.data]));
      const a = document.createElement('a'); a.href = u; a.download = 'crm.xlsx';
      document.body.appendChild(a); a.click(); a.remove();
      toast.success(t('crm_exported'));
    } catch { toast.error(t('crm_errExport')); }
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
  const Btn = ({ onClick, disabled, children, cls = 'btn-accent', full = true }) => (
    <button type={full ? 'submit' : 'button'} onClick={onClick} disabled={disabled || sv}
      className={`${full ? 'flex-1' : ''} px-4 py-2.5 ${cls} text-white rounded-lg transition-colors disabled:opacity-50 font-medium text-sm`}>
      {sv && full ? <span className="flex items-center justify-center gap-2"><Sp /> {t('crm_processing')}</span> : children}
    </button>
  );
  const CancelBtn = ({ k }) => <Btn full={false} onClick={() => setModals({ ...modals, [k]: false })} cls="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600">{t('cancel')}</Btn>;

  const leadStatuses = ['pending', 'qualified', 'proposal', 'negotiation', 'won', 'lost'];
  const campaignStatuses = ['draft', 'running', 'completed', 'cancelled'];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('crm_title')}</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">{t('crm_subtitle')}</p>
        </div>
        <div className="flex gap-2">
          {tab === 'contacts' && isAdmin && <button onClick={() => setModals({ ...modals, contact: true })} className="flex items-center gap-2 btn-accent text-sm"><Plus className="w-4 h-4" /> {t('crm_newContact')}</button>}
          {tab === 'leads' && isAdmin && <button onClick={() => setModals({ ...modals, lead: true })} className="flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors shadow-sm text-sm"><Plus className="w-4 h-4" /> {t('crm_newLead')}</button>}
          {tab === 'campaigns' && isAdmin && <button onClick={() => setModals({ ...modals, campaign: true })} className="flex items-center gap-2 btn-accent text-sm"><Plus className="w-4 h-4" /> {t('crm_newCampaign')}</button>}
          <button onClick={hExport} className="flex items-center gap-2 px-4 py-2.5 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors shadow-sm text-sm"><Download className="w-4 h-4" /> {t('export')}</button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {STATS.map(({ key, lk, icon: I, color }) => (
          <div key={key} className="relative overflow-hidden bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
            <div className={`absolute top-0 ${locale === 'ar' ? 'left-0' : 'right-0'} w-20 h-20 bg-gradient-to-br ${color} opacity-10 rounded-bl-full`} />
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-lg bg-gradient-to-br ${color} text-white`}><I className="w-5 h-5" /></div>
              <div><p className="text-xs text-gray-500 dark:text-gray-400">{t(lk)}</p><p className="text-lg font-bold text-gray-900 dark:text-gray-100">{key === 'won_deals' ? fm(stats[key]) : (stats[key] || '-')}</p></div>
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 bg-white dark:bg-gray-800 rounded-xl p-1.5 shadow-sm border border-gray-100 dark:border-gray-700">
        {TABS.map(tb => { const I = tb.icon; return <button key={tb.id} onClick={() => setTab(tb.id)} className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${tab === tb.id ? 'bg-accent-600 text-white shadow-sm' : 'text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/50'}`}><I className="w-4 h-4" /> {t(tb.nk)}</button>; })}
      </div>

      {/* Search & Filter */}
      <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input type="text" placeholder={t('search')} value={search} onChange={e => setSearch(e.target.value)} className="w-full pr-10 pl-4 py-2.5 border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-transparent outline-none" />
          </div>
          {tab !== 'segments' && (
            <select value={sFilter} onChange={e => setSFilter(e.target.value)} className={`${ic} bg-white dark:bg-gray-700`}>
              <option value="">{t('crm_allStatuses')}</option>
              {(tab === 'contacts' ? ['active', 'inactive'] : tab === 'leads' ? leadStatuses : campaignStatuses).map(s => <option key={s} value={s}>{t(SL[s])}</option>)}
            </select>
          )}
        </div>
      </div>

      {/* ─── Contacts Tab ─── */}
      {tab === 'contacts' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
          {ld ? <div className="p-12 text-center text-gray-400 flex items-center justify-center gap-2"><Sp /> {t('loading')}</div> : contacts.length === 0 ? <div className="p-12 text-center"><Users className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" /><p className="text-gray-500">{t('crm_noContacts')}</p></div> : (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
                <Th>{t('name')}</Th><Th>{t('email')}</Th><Th>{t('phone')}</Th><Th>{t('crm_company')}</Th><Th>{t('crm_source')}</Th><Th>{t('status')}</Th>
              </tr></thead>
              <tbody>{contacts.map(c => (
                <tr key={c.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{c.name}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{c.email || '-'}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{c.phone || '-'}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{c.company || '-'}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{c.source || '-'}</td>
                  <td className="px-4 py-3"><span className={badge(c.status)}>{t(SL[c.status])}</span></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      )}

      {/* ─── Leads Tab ─── */}
      {tab === 'leads' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
          {ld ? <div className="p-12 text-center text-gray-400 flex items-center justify-center gap-2"><Sp /> {t('loading')}</div> : leads.length === 0 ? <div className="p-12 text-center"><Target className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" /><p className="text-gray-500">{t('crm_noLeads')}</p></div> : (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
                <Th>{t('crm_titleCol')}</Th><Th>{t('crm_tabContacts')}</Th><Th>{t('crm_value')}</Th><Th>{t('crm_probability')}</Th><Th>{t('crm_stage')}</Th><Th>{t('status')}</Th><Th>{t('actions')}</Th>
              </tr></thead>
              <tbody>{leads.map(l => (
                <tr key={l.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{l.title}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{l.contact_name || '-'}</td>
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{fm(l.value)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{l.probability != null ? `${l.probability}%` : '-'}</td>
                  <td className="px-4 py-3"><span className={badge(l.stage)}>{t(SL[l.stage])}</span></td>
                  <td className="px-4 py-3"><span className={badge(l.status)}>{t(SL[l.status])}</span></td>
                  <td className="px-4 py-3">{isAdmin && <select
                    value={l.status} onChange={e => hChangeLeadStatus(l.id, e.target.value)}
                    className="text-xs border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md px-2 py-1 outline-none focus:ring-2 focus:ring-accent-500"
                  >
                    {leadStatuses.map(s => <option key={s} value={s}>{t(SL[s])}</option>)}
                  </select>}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      )}

      {/* ─── Segments Tab ─── */}
      {tab === 'segments' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
          {ld ? <div className="p-12 text-center text-gray-400 flex items-center justify-center gap-2"><Sp /> {t('loading')}</div> : segments.length === 0 ? <div className="p-12 text-center"><PieChart className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" /><p className="text-gray-500">{t('crm_noSegments')}</p></div> : (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
                <Th>{t('name')}</Th><Th>{t('crm_customerCount')}</Th><Th>{t('crm_discount')}</Th><Th>{t('status')}</Th>
              </tr></thead>
              <tbody>{segments.map(s => (
                <tr key={s.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{s.name}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{s.customer_count || 0}</td>
                  <td className="px-4 py-3 text-emerald-600 dark:text-emerald-400 font-medium">{s.discount != null ? `${s.discount}%` : '-'}</td>
                  <td className="px-4 py-3"><span className={badge(s.is_active ? 'active' : 'inactive')}>{s.is_active ? t('active') : t('inactive')}</span></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      )}

      {/* ─── Campaigns Tab ─── */}
      {tab === 'campaigns' && (
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
          {ld ? <div className="p-12 text-center text-gray-400 flex items-center justify-center gap-2"><Sp /> {t('loading')}</div> : campaigns.length === 0 ? <div className="p-12 text-center"><Megaphone className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" /><p className="text-gray-500">{t('crm_noCampaigns')}</p></div> : (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
                <Th>{t('name')}</Th><Th>{t('type')}</Th><Th>{t('status')}</Th><Th>{t('crm_budget')}</Th><Th>{t('crm_startDate')}</Th><Th>{t('crm_endDate')}</Th>
              </tr></thead>
              <tbody>{campaigns.map(c => (
                <tr key={c.id} className="border-b border-gray-50 dark:border-gray-700/50 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{c.name}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{c.type || '-'}</td>
                  <td className="px-4 py-3">
                    <select
                      value={c.status} onChange={e => hChangeCampaignStatus(c.id, e.target.value)}
                      className="text-xs border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-md px-2 py-1 outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {campaignStatuses.map(s => <option key={s} value={s}>{t(SL[s])}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3 font-medium text-gray-900 dark:text-gray-100">{fm(c.budget)}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{c.start_date || '-'}</td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{c.end_date || '-'}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </div>
      )}

      {/* ─── Create Contact Modal ─── */}
      <Modal k="contact" title={t('crm_modalCreateContact')}><form onSubmit={hCreateContact} className="p-5 space-y-4">
        <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('name')} *</label><input type="text" value={cForm.name} onChange={e => setCForm({ ...cForm, name: e.target.value })} required placeholder={t('crm_contactNamePh')} className={ic} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('email')}</label><input type="email" value={cForm.email} onChange={e => setCForm({ ...cForm, email: e.target.value })} placeholder="email@example.com" className={ic} /></div>
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('phone')}</label><input type="text" value={cForm.phone} onChange={e => setCForm({ ...cForm, phone: e.target.value })} placeholder="+966xxxxxxxxx" className={ic} /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('crm_company')}</label><input type="text" value={cForm.company} onChange={e => setCForm({ ...cForm, company: e.target.value })} placeholder={t('crm_companyNamePh')} className={ic} /></div>
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('crm_source')}</label><input type="text" value={cForm.source} onChange={e => setCForm({ ...cForm, source: e.target.value })} placeholder={t('crm_sourcePh')} className={ic} /></div>
        </div>
        <div className="flex gap-3 pt-2"><Btn>{t('create')}</Btn><CancelBtn k="contact" /></div>
      </form></Modal>

      {/* ─── Create Lead Modal ─── */}
      <Modal k="lead" title={t('crm_modalCreateLead')}><form onSubmit={hCreateLead} className="p-5 space-y-4">
        <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('crm_titleCol')} *</label><input type="text" value={lForm.title} onChange={e => setLForm({ ...lForm, title: e.target.value })} required placeholder={t('crm_leadTitlePh')} className={ic} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('crm_tabContacts')} *</label><input type="text" value={lForm.contact} onChange={e => setLForm({ ...lForm, contact: e.target.value })} required placeholder={t('crm_contactIdPh')} className={ic} /></div>
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('crm_value')} *</label><input type="number" step="0.01" value={lForm.value} onChange={e => setLForm({ ...lForm, value: e.target.value })} required className={ic} /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('crm_probabilityPh')}</label><input type="number" min="0" max="100" value={lForm.probability} onChange={e => setLForm({ ...lForm, probability: e.target.value })} placeholder="50" className={ic} /></div>
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('crm_stage')}</label>
            <select value={lForm.stage} onChange={e => setLForm({ ...lForm, stage: e.target.value })} className={`${ic} bg-white dark:bg-gray-700`}>
              <option value="">{t('crm_choose')}</option>
              {leadStatuses.map(s => <option key={s} value={s}>{t(SL[s])}</option>)}
            </select>
          </div>
        </div>
        <div className="flex gap-3 pt-2"><Btn cls="bg-emerald-600 hover:bg-emerald-700">{t('create')}</Btn><CancelBtn k="lead" /></div>
      </form></Modal>

      {/* ─── Create Campaign Modal ─── */}
      <Modal k="campaign" title={t('crm_modalCreateCampaign')}><form onSubmit={hCreateCampaign} className="p-5 space-y-4">
        <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('crm_campaignNameLabel')} *</label><input type="text" value={campForm.name} onChange={e => setCampForm({ ...campForm, name: e.target.value })} required placeholder={t('crm_campaignNamePh')} className={ic} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('type')} *</label><input type="text" value={campForm.type} onChange={e => setCampForm({ ...campForm, type: e.target.value })} required placeholder={t('crm_campaignTypePh')} className={ic} /></div>
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('crm_budget')} *</label><input type="number" step="0.01" value={campForm.budget} onChange={e => setCampForm({ ...campForm, budget: e.target.value })} required className={ic} /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('crm_startDate')}</label><input type="date" value={campForm.start_date} onChange={e => setCampForm({ ...campForm, start_date: e.target.value })} className={ic} /></div>
          <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('crm_endDate')}</label><input type="date" value={campForm.end_date} onChange={e => setCampForm({ ...campForm, end_date: e.target.value })} className={ic} /></div>
        </div>
        <div className="flex gap-3 pt-2"><Btn cls="bg-purple-600 hover:bg-purple-700">{t('create')}</Btn><CancelBtn k="campaign" /></div>
      </form></Modal>
    </div>
  );
}