/**
 * Advanced Analytics Dashboard page – التحليلات المتقدمة (RTL Arabic ERP)
 * Dashboard overview with stats cards, key metrics, top products, and financial summary.
 * Supports dark mode and i18n.
 * All data fetched from real API endpoints.
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ordersAPI, accountingAPI, dashboardAPI, analyticsAPI } from '../api';
import toast from 'react-hot-toast';
import {
  DollarSign, TrendingDown, TrendingUp, Users, ShoppingCart, Package,
  ArrowUp, ArrowDown, BarChart3, Activity, Eye, Download, RefreshCw,
  CreditCard, PieChart, FileText, AlertTriangle, BrainCircuit, UserCircle, HeartHandshake,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

/* eslint-disable react/prop-types */

const SC = {
  up: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  down: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  neutral: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
  revenue: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  expense: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
  profit: 'bg-accent-50 text-accent-700 dark:bg-accent-900/30 dark:text-accent-400',
};

const SL_KEYS = {
  up: 'analyt_trendUp', down: 'analyt_trendDown', neutral: 'analyt_trendNeutral',
  revenue: 'analyt_revenue', expense: 'analyt_expense', profit: 'analyt_profit',
};

  const TABS_KEYS = [
  { id: 'overview', nameKey: 'analyt_overview', icon: BarChart3 },
];

const STATS_KEYS = [
  { key: 'total_revenue', labelKey: 'analyt_totalRevenue', icon: DollarSign, color: 'from-emerald-500 to-emerald-600' },
  { key: 'total_expenses', labelKey: 'analyt_totalExpenses', icon: TrendingDown, color: 'from-red-500 to-red-600' },
  { key: 'net_profit', labelKey: 'analyt_netProfit', icon: TrendingUp, color: 'from-accent-500 to-accent-600' },
  { key: 'active_customers', labelKey: 'analyt_activeCustomers', icon: Users, color: 'from-accent-500 to-accent-600' },
  { key: 'total_orders', labelKey: 'analyt_orders', icon: ShoppingCart, color: 'from-amber-500 to-amber-600' },
  { key: 'total_products', labelKey: 'analyt_products', icon: Package, color: 'from-teal-500 to-teal-600' },
];

const Sp = () => (<svg className="animate-spin h-4 w-4" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>);

const activityIcons = {
  order: <ShoppingCart className="w-4 h-4" />,
  payment: <CreditCard className="w-4 h-4" />,
  invoice: <FileText className="w-4 h-4" />,
  customer: <Users className="w-4 h-4" />,
  product: <Package className="w-4 h-4" />,
  alert: <AlertTriangle className="w-4 h-4" />,
};

const activityColorClasses = {
  emerald: 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400',
  blue:    'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
  red:     'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400',
  purple:  'bg-purple-100 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400',
  gray:    'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400',
};

export default function AnalyticsPage() {
  const { t, locale } = useI18n();
  const navigate = useNavigate();

  const SL = {
    up: t('analyt_trendUp'), down: t('analyt_trendDown'), neutral: t('analyt_trendNeutral'),
    revenue: t('analyt_revenue'), expense: t('analyt_expense'), profit: t('analyt_profit'),
  };

  const TABS = TABS_KEYS.map(tb => ({ ...tb, name: t(tb.nameKey) }));

  const STATS = STATS_KEYS.map(s => ({ ...s, label: t(s.labelKey) }));
  const nl = locale === 'ar' ? 'ar-SA' : 'en-US';
  const fm = (v) => Number(v || 0).toLocaleString(nl, { minimumFractionDigits: 2 });
  const fmShort = (v) => Number(v || 0).toLocaleString(nl, { maximumFractionDigits: 0 });

  const [ld, setLd] = useState(false);
  const [stats, setStats] = useState({});
  const [financialSummary, setFinancialSummary] = useState({ income: 0, expenses: 0, profit: 0 });
  const [topProducts, setTopProducts] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [monthlyComparison, setMonthlyComparison] = useState([]);

  const [modals, setModals] = useState({ detail: false });
  const [selMetric, setSelMetric] = useState(null);

  const ic = 'w-full px-3 py-2.5 border border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white dark:placeholder-gray-400 rounded-lg focus:ring-2 focus:ring-accent-500 focus:border-transparent outline-none';
  const badge = (s) => `px-2.5 py-1 rounded-full text-xs font-medium ${SC[s] || ''}`;
  const Th = ({ children }) => <th className="px-4 py-3 text-right font-medium">{children}</th>;

  const loadDashboardData = async () => {
    setLd(true);
    try {
      const [salesRes, accountingRes, dashboardRes, salesAnalyticsRes, liveRes] = await Promise.all([
        ordersAPI.getStats().catch(() => null),
        accountingAPI.getStats().catch(() => null),
        dashboardAPI.getStats().catch(() => null),
        analyticsAPI.sales({}).catch(() => null),
        dashboardAPI.liveStats().catch(() => null),
      ]);
      const salesData = salesRes?.data || {};
      const acctData = accountingRes?.data || {};
      const analyticsData = dashboardRes?.data || {};
      const reportsData = salesAnalyticsRes?.data || {};
      const liveData = liveRes?.data || {};

      setStats({
        total_revenue: salesData.total_revenue || acctData.total_revenue || 0,
        total_expenses: acctData.total_expenses || 0,
        net_profit: acctData.net_profit || (salesData.total_revenue || 0) - (acctData.total_expenses || 0),
        active_customers: salesData.active_customers || 0,
        total_orders: salesData.total_orders || 0,
        total_products: analyticsData.total_products || acctData.total_products || 0,
      });
      setFinancialSummary({
        income: acctData.total_income || acctData.total_revenue || salesData.total_revenue || 0,
        expenses: acctData.total_expenses || 0,
        profit: acctData.net_profit || (acctData.total_income || 0) - (acctData.total_expenses || 0),
      });

      // top_products — from sales analytics reports endpoint
      if (Array.isArray(reportsData.top_products)) {
        setTopProducts(reportsData.top_products);
      }

      // recent_activities — from live stats or dashboard stats
      const activities = liveData.recent_activity || analyticsData.recent_activities || [];
      setRecentActivities(Array.isArray(activities) ? activities : []);

      // monthly_comparison — from sales analytics reports endpoint
      if (Array.isArray(reportsData.monthly_comparison)) {
        setMonthlyComparison(reportsData.monthly_comparison);
      } else if (Array.isArray(reportsData.monthly_sales)) {
        setMonthlyComparison(reportsData.monthly_sales);
      }
    } catch (err) {
      if (process.env.NODE_ENV === 'development') {
        console.error('Error loading analytics data:', err);
      }
      toast.error(t('analyt_loadError'));
      setTopProducts([]);
      setRecentActivities([]);
      setMonthlyComparison([]);
    } finally {
      setLd(false);
    }
  };

  useEffect(() => { loadDashboardData(); }, []);

  const hExport = async () => {
    // TODO: implement actual export logic
    toast.info(t('analyt_exportNotAvailable'));
  };

  const Modal = ({ k, title, children }) => modals[k] && (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b dark:border-gray-700">
          <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{title}</h3>
          <button onClick={() => setModals({ ...modals, [k]: false })} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 p-1"><span className="w-5 h-5 flex items-center justify-center text-lg leading-none">&times;</span></button>
        </div>
        {children}
      </div>
    </div>
  );

  const Btn = ({ onClick, disabled, children, cls = 'btn-accent', full = true }) => (
    <button type={full ? 'submit' : 'button'} onClick={onClick} disabled={disabled}
      className={`${full ? 'flex-1' : ''} px-4 py-2.5 ${cls} text-white rounded-lg transition-colors disabled:opacity-50 font-medium text-sm`}>
      {children}
    </button>
  );
  const CancelBtn = ({ k }) => <Btn full={false} onClick={() => setModals({ ...modals, [k]: false })} cls="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600">{t('cancel')}</Btn>;

  const currentMonthSales = monthlyComparison.length > 0 ? monthlyComparison[monthlyComparison.length - 1] : null;
  const previousMonthSales = monthlyComparison.length > 1 ? monthlyComparison[monthlyComparison.length - 2] : null;
  const salesChange = currentMonthSales && previousMonthSales && previousMonthSales.sales > 0
    ? ((currentMonthSales.sales - previousMonthSales.sales) / previousMonthSales.sales * 100).toFixed(1)
    : 0;
  const ordersChange = currentMonthSales && previousMonthSales && previousMonthSales.orders > 0
    ? ((currentMonthSales.orders - previousMonthSales.orders) / previousMonthSales.orders * 100).toFixed(1)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('analyt_advancedAnalytics')}</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">{t('analyt_subtitle')}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => loadDashboardData()} className="flex items-center gap-2 px-4 py-2.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors shadow-sm text-sm">
            {ld ? <Sp /> : <RefreshCw className="w-4 h-4" />} {t('refresh')}
          </button>
          <button onClick={hExport} className="flex items-center gap-2 btn-accent text-sm"><Download className="w-4 h-4" /> {t('analyt_exportReport')}</button>
        </div>
      </div>

      {/* Smart Analytics Navigation Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { title: t('salesForecasting'), desc: t('salesForecastingDesc'), icon: BrainCircuit, path: '/analytics/forecasting', color: 'from-violet-500 to-purple-600', bg: 'bg-violet-50 dark:bg-violet-900/20' },
          { title: t('anomalyDetectionNav'), desc: t('anomalyDetectionNavDesc'), icon: AlertTriangle, path: '/analytics/anomalies', color: 'from-amber-500 to-orange-600', bg: 'bg-amber-50 dark:bg-amber-900/20' },
          { title: t('customerInsightsNav'), desc: t('customerInsightsNavDesc'), icon: UserCircle, path: '/analytics/customers', color: 'from-cyan-500 to-blue-600', bg: 'bg-cyan-50 dark:bg-cyan-900/20' },
          { title: t('crmAnalyticsNav'), desc: t('crmAnalyticsNavDesc'), icon: HeartHandshake, path: '/crm/analytics', color: 'from-pink-500 to-rose-600', bg: 'bg-pink-50 dark:bg-pink-900/20' },
        ].map(({ title, desc, icon: I, path, color, bg }) => (
          <button
            key={path}
            onClick={() => navigate(path)}
            className={`${bg} rounded-xl p-5 border border-gray-100 dark:border-gray-700 hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5 text-right group`}
          >
            <div className="flex items-center gap-3 mb-3">
              <div className={`p-2.5 rounded-lg bg-gradient-to-br ${color} text-white shadow-md group-hover:scale-110 transition-transform`}>
                <I className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100">{title}</h3>
            </div>
            <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{desc}</p>
          </button>
        ))}
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {STATS.map(({ key, label, icon: I, color }) => (
          <div key={key} className="relative overflow-hidden bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700 cursor-pointer hover:shadow-md transition-shadow"
            onClick={() => { setSelMetric({ key, label }); setModals({ ...modals, detail: true }); }}>
            <div className={`absolute top-0 ${locale === 'ar' ? 'left-0' : 'right-0'} w-20 h-20 bg-gradient-to-br ${color} opacity-10 rounded-bl-full`} />
            <div className="flex items-center gap-3">
              <div className={`p-2.5 rounded-lg bg-gradient-to-br ${color} text-white`}><I className="w-5 h-5" /></div>
              <div className="flex-1">
                <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
                <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
                  {key === 'compliance_rate' ? (stats[key] || '0%')
                    : key.includes('revenue') || key.includes('expense') || key.includes('profit')
                      ? `${fmShort(stats[key])} ${t('analyt_sar')}`
                      : (stats[key] ?? '-').toLocaleString(nl)}
                </p>
              </div>
              <Eye className="w-4 h-4 text-gray-400" />
            </div>
          </div>
        ))}
      </div>

      {/* Key Metrics — Monthly Sales Comparison */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-accent-600 dark:text-accent-400" />
            <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">{t('analyt_monthlySalesComparison')}</h2>
          </div>
        </div>
        <div className="p-4">
          {monthlyComparison.length > 0 ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                {monthlyComparison.map((m, i) => {
                  const prev = i > 0 ? monthlyComparison[i - 1] : null;
                  const change = prev && prev.sales > 0 ? ((m.sales - prev.sales) / prev.sales * 100).toFixed(1) : 0;
                  return (
                    <div key={m.month} className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-3 text-center">
                      <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">{m.month}</p>
                      <p className="text-sm font-bold text-gray-900 dark:text-gray-100">{fmShort(m.sales)}</p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{m.orders} {t('analyt_order')}</p>
                      <div className={`mt-1 flex items-center justify-center gap-0.5 text-xs font-medium ${Number(change) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                        {Number(change) >= 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
                        {Math.abs(change)}%
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Summary row */}
              <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-lg p-4 flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-emerald-500 text-white"><DollarSign className="w-5 h-5" /></div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{t('analyt_avgMonthlySales')}</p>
                    <p className="text-lg font-bold text-gray-900 dark:text-gray-100">{fmShort(monthlyComparison.reduce((s, m) => s + m.sales, 0) / monthlyComparison.length)} {t('analyt_sar')}</p>
                  </div>
                </div>
                <div className="bg-accent-50 dark:bg-accent-900/20 rounded-lg p-4 flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-accent-500 text-white"><ShoppingCart className="w-5 h-5" /></div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{t('analyt_avgMonthlyOrders')}</p>
                    <p className="text-lg font-bold text-gray-900 dark:text-gray-100">{Math.round(monthlyComparison.reduce((s, m) => s + m.orders, 0) / monthlyComparison.length)}</p>
                  </div>
                </div>
                <div className={`rounded-lg p-4 flex items-center gap-3 ${Number(salesChange) >= 0 ? 'bg-emerald-50 dark:bg-emerald-900/20' : 'bg-red-50 dark:bg-red-900/20'}`}>
                  <div className={`p-2 rounded-lg text-white ${Number(salesChange) >= 0 ? 'bg-emerald-500' : 'bg-red-500'}`}>
                    {Number(salesChange) >= 0 ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{t('analyt_salesChangePrevMonth')}</p>
                    <p className={`text-lg font-bold ${Number(salesChange) >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                      {Number(salesChange) >= 0 ? '+' : ''}{salesChange}%
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 text-center text-gray-400">
              <BarChart3 className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">{t('analyt_noMonthlyData')}</p>
            </div>
          )}
        </div>
      </div>

      {/* Two-column layout: Top Products + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Products */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-2">
              <PieChart className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">{t('analyt_topProducts')}</h2>
            </div>
            <span className="text-xs text-gray-400">{t('analyt_top5')}</span>
          </div>
          {topProducts.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="bg-gray-50 dark:bg-gray-800/70 text-gray-600 dark:text-gray-300 border-b dark:border-gray-700">
                  <Th>#</Th><Th>{t('analyt_product')}</Th><Th>{t('analyt_revenue')}</Th><Th>{t('analyt_units')}</Th><Th>{t('analyt_trend')}</Th>
                </tr></thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                  {topProducts.map((p, i) => (
                    <tr key={p.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                      <td className="px-4 py-3">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white ${i === 0 ? 'bg-amber-500' : i === 1 ? 'bg-gray-400' : i === 2 ? 'bg-orange-400' : 'bg-gray-300 dark:bg-gray-600'}`}>{i + 1}</span>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900 dark:text-gray-100 text-sm">{p.name}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{p.category || ''}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-gray-900 dark:text-gray-100">{fmShort(p.revenue)} {t('analyt_sar')}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{p.units}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 ${p.trend === 'up' ? 'text-emerald-600 dark:text-emerald-400' : p.trend === 'down' ? 'text-red-600 dark:text-red-400' : 'text-gray-500'}`}>
                          {p.trend === 'up' ? <ArrowUp className="w-3 h-3" /> : p.trend === 'down' ? <ArrowDown className="w-3 h-3" /> : <span className="w-3 h-3">—</span>}
                          <span className="text-xs">{SL[p.trend] || p.trend}</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-8 text-center text-gray-400">
              <PieChart className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">{t('analyt_noProductData')}</p>
              <p className="text-xs mt-1">{t('analyt_productDataHint')}</p>
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
          <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700">
            <div className="flex items-center gap-2">
              <Activity className="w-5 h-5 text-accent-600 dark:text-accent-400" />
              <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">{t('analyt_recentActivity')}</h2>
            </div>
          </div>
          {recentActivities.length > 0 ? (
            <div className="divide-y divide-gray-100 dark:divide-gray-700 max-h-[420px] overflow-y-auto">
              {recentActivities.map(a => (
                <div key={a.id} className="flex items-start gap-3 p-4 hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                  <div className={`p-2 rounded-lg bg-gray-100 dark:bg-gray-700 mt-0.5 ${activityColorClasses[a.color] || ''}`}>
                    {activityIcons[a.type] || <Activity className="w-4 h-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-900 dark:text-gray-100">{a.text}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{a.time}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-gray-400">
              <Activity className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm">{t('analyt_noRecentActivity')}</p>
              <p className="text-xs mt-1">{t('analyt_activityHint')}</p>
            </div>
          )}
        </div>
      </div>

      {/* Financial Summary */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 overflow-hidden">
        <div className="flex items-center justify-between p-4 border-b border-gray-100 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-accent-600 dark:text-accent-400" />
            <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">{t('analyt_financialSummary')}</h2>
          </div>
        </div>
        <div className="p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Income */}
            <div className="bg-gradient-to-br from-emerald-50 to-emerald-100/50 dark:from-emerald-900/20 dark:to-emerald-900/10 rounded-xl p-5 border border-emerald-200 dark:border-emerald-800/50">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2.5 rounded-lg bg-emerald-500 text-white"><TrendingUp className="w-5 h-5" /></div>
                <div>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{t('analyt_totalRevenue')}</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300">{fmShort(financialSummary.income)} <span className="text-sm font-normal">{t('analyt_sar')}</span></p>
            </div>

            {/* Expenses */}
            <div className="bg-gradient-to-br from-red-50 to-red-100/50 dark:from-red-900/20 dark:to-red-900/10 rounded-xl p-5 border border-red-200 dark:border-red-800/50">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2.5 rounded-lg bg-red-500 text-white"><TrendingDown className="w-5 h-5" /></div>
                <div>
                  <p className="text-xs text-red-600 dark:text-red-400 font-medium">{t('analyt_totalExpenses')}</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-red-700 dark:text-red-300">{fmShort(financialSummary.expenses)} <span className="text-sm font-normal">{t('analyt_sar')}</span></p>
            </div>

            {/* Profit */}
            <div className="bg-gradient-to-br from-accent-50 to-accent-100/50 dark:from-accent-900/20 dark:to-accent-900/10 rounded-xl p-5 border border-accent-200 dark:border-accent-800/50">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2.5 rounded-lg bg-accent-500 text-white"><DollarSign className="w-5 h-5" /></div>
                <div>
                  <p className="text-xs text-accent-600 dark:text-accent-400 font-medium">{t('analyt_netProfit')}</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-accent-700 dark:text-accent-300">{fmShort(financialSummary.profit)} <span className="text-sm font-normal">{t('analyt_sar')}</span></p>
              <div className="mt-2">
                <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-1">
                  <span>{t('analyt_profitMargin')}</span>
                  <span className="font-medium">{financialSummary.income > 0 ? ((financialSummary.profit / financialSummary.income) * 100).toFixed(1) : 0}%</span>
                </div>
                  <div className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div className="h-full bg-accent-500 rounded-full transition-all" style={{ width: `${financialSummary.income > 0 ? Math.min(100, (financialSummary.profit / financialSummary.income) * 100) : 0}%` }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Detail Modal ─── */}
      <Modal k="detail" title={selMetric ? `${t('analyt_details')}: ${selMetric.label}` : t('analyt_details')}>
        <div className="p-5 space-y-4">
          {selMetric && (
            <>
              <div className="text-center py-4">
                <p className="text-sm text-gray-500 dark:text-gray-400">{selMetric.label}</p>
                <p className="text-3xl font-bold text-gray-900 dark:text-gray-100 mt-2">
                  {selMetric.key.includes('revenue') || selMetric.key.includes('expense') || selMetric.key.includes('profit')
                    ? `${fmShort(stats[selMetric.key])} ${t('analyt_sar')}`
                    : (stats[selMetric.key] ?? '-').toLocaleString(nl)}
                </p>
              </div>
              {monthlyComparison.length > 0 && (
                <div className="bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4">
                  <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">{t('analyt_last6Months')}</h4>
                  <div className="space-y-2">
                    {monthlyComparison.map(m => (
                      <div key={m.month} className="flex items-center justify-between text-sm">
                        <span className="text-gray-600 dark:text-gray-400">{m.month}</span>
                        <span className="font-medium text-gray-900 dark:text-gray-100">{fmShort(m.sales)} {t('analyt_sar')}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
          <div className="flex gap-3 pt-2"><Btn full={false} onClick={() => setModals({ ...modals, detail: false })}>{t('close')}</Btn></div>
        </div>
      </Modal>
    </div>
  );
}
