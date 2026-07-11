/**
 * Dashboard - Interactive with Recharts charts, date filtering, and stats.
 * Uses Recharts library for professional interactive charts.
 * Supports dark mode and i18n (Arabic / English).
 */

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { useTheme } from '../context/ThemeContext';
import { useNavigate } from 'react-router-dom';
import { dashboardAPI, notificationsAPI, paymentsAPI, payrollAPI, invoicingAPI } from '../api';
import {
  Shield, User, Package, ShoppingCart, DollarSign, Users,
  Activity, AlertTriangle, TrendingUp, TrendingDown,
  BookOpen, FileText, UserCog, PieChart as PieIcon, BarChart3,
  Bell, BellOff, Truck, FolderKanban, Check, Loader2,
  ArrowUpRight, ArrowDownRight, Minus, Filter, RefreshCw,
  Building2, Landmark, FileSignature, CreditCard, Calendar, Receipt, Wallet,
  Clock, Plus, Edit, Trash2, LogIn, LogOut, Download, Upload, Zap,
  BrainCircuit,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Legend, ComposedChart, Line,
} from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#14b8a6'];

/* ── Custom Tooltip ── */
const ChartTooltip = ({ active, payload, label, isDark, locale, fmt }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className={`rounded-xl shadow-lg border p-3 text-xs ${isDark ? 'bg-gray-800 border-gray-700 text-gray-200' : 'bg-white border-gray-200 text-gray-800'}`}>
      <p className="font-semibold mb-1.5">{label}</p>
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className="text-gray-500 dark:text-gray-400">{entry.name}:</span>
          <span className="font-bold" dir="ltr">{fmt(entry.value)}</span>
        </div>
      ))}
    </div>
  );
};

/* ── Custom Legend ── */
const CustomLegend = ({ payload, isDark }) => {
  if (!payload) return null;
  return (
    <div className="flex flex-wrap justify-center gap-3 mt-2">
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-1.5 text-xs">
          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
          <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>{entry.value}</span>
        </div>
      ))}
    </div>
  );
};

export default function DashboardPage() {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [liveData, setLiveData] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const dashAbortRef = useRef(null);
  const liveAbortRef = useRef(null);

  const { isDark } = useTheme();

  const fmt = useCallback((val) =>
    Number(val || 0).toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }),
    [locale],
  );

  const cur = t('currency');

  const STATUS_COLORS = useMemo(() => ({
    pending:    { bg: 'bg-yellow-100 dark:bg-yellow-900/30',  text: 'text-yellow-700 dark:text-yellow-300',  label: t('onHold') },
    confirmed:  { bg: 'bg-riadah-100 dark:bg-riadah-900/30',     text: 'text-riadah-700 dark:text-accent-300',     label: t('confirmedOrders') },
    processing: { bg: 'bg-indigo-100 dark:bg-indigo-900/30', text: 'text-indigo-700 dark:text-indigo-300', label: t('processing') },
    shipped:    { bg: 'bg-purple-100 dark:bg-purple-900/30', text: 'text-purple-700 dark:text-purple-300', label: t('shipped') },
    delivered:  { bg: 'bg-green-100 dark:bg-green-900/30',   text: 'text-green-700 dark:text-green-300',   label: t('received') },
    cancelled:  { bg: 'bg-red-100 dark:bg-red-900/30',       text: 'text-red-700 dark:text-red-300',       label: t('cancel') },
  }), [t]);

  /* ── Fetch dashboard data ── */
  const fetchDashboard = useCallback(async (showRefresh = false) => {
    dashAbortRef.current?.abort();
    const controller = new AbortController();
    dashAbortRef.current = controller;
    if (showRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const params = {};
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;
      const [statsRes, notifRes, payRes, prRes, invRes] = await Promise.all([
        dashboardAPI.getStats({ ...params, signal: controller.signal }),
        notificationsAPI.list({ signal: controller.signal }).catch(() => null),
        paymentsAPI.getStats({ signal: controller.signal }).catch(() => null),
        payrollAPI.getStats({ signal: controller.signal }).catch(() => null),
        invoicingAPI.getStats({ signal: controller.signal }).catch(() => null),
      ]);
      if (!controller.signal.aborted) {
        setData(prev => ({
          ...statsRes.data,
          payments: payRes?.data || {},
          payroll: prRes?.data || {},
          invoicing: invRes?.data || {},
        }));
        if (notifRes) setNotifications(notifRes.data.results || []);
      }
    } catch (error) {
      if (!error.name?.includes('Abort') && error.code !== 'ERR_CANCELED') {
        if (process.env.NODE_ENV === 'development') {
          console.error('[DashboardPage] fetchDashboardData failed:', error);
        }
        toast.error(t('loadFailed'));
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [dateFrom, dateTo, t]);

  useEffect(() => { fetchDashboard(); return () => dashAbortRef.current?.abort(); }, [fetchDashboard]);

  /* ── Auto-refresh: fetch live stats every 60 seconds ── */
  const fetchLiveStats = useCallback(async () => {
    liveAbortRef.current?.abort();
    const controller = new AbortController();
    liveAbortRef.current = controller;
    try {
      const res = await dashboardAPI.liveStats({ signal: controller.signal });
      if (!controller.signal.aborted) {
        setLiveData(res.data);
        setLastUpdated(new Date());
      }
    } catch {
      // silent fail for background refresh
    }
  }, []);

  useEffect(() => {
    fetchLiveStats();
    const interval = setInterval(fetchLiveStats, 60000);
    return () => { clearInterval(interval); liveAbortRef.current?.abort(); };
  }, [fetchLiveStats]);

  /* ── Prepare chart data ── */
  const salesData = useMemo(() => {
    const monthly = data?.sales?.monthly_sales || [];
    return monthly.map(d => ({
      name: d.month?.slice(5) || '',
      [t('sales')]: d.total || 0,
      [t('profit')]: d.profit || 0,
    }));
  }, [data, t]);

  const purchaseData = useMemo(() => {
    const monthly = data?.purchases?.monthly_purchases || [];
    return monthly.map(d => ({
      name: d.month?.slice(5) || '',
      [t('purchases')]: d.total || 0,
    }));
  }, [data, t]);

  const statusData = useMemo(() => {
    return (data?.sales?.status_distribution || []).map(s => {
      const info = STATUS_COLORS[s.status] || { label: s.status };
      return { name: info.label, value: s.count };
    }).filter(s => s.value > 0);
  }, [data, STATUS_COLORS]);

  const revenueData = useMemo(() => [
    { name: t('revenue'), value: parseFloat(data?.accounting?.total_revenue || 0) },
    { name: t('expenses'), value: parseFloat(data?.accounting?.total_expenses || 0) },
    { name: t('netProfit'), value: Math.abs(parseFloat(data?.accounting?.net_profit || 0)) },
  ].filter(s => s.value > 0), [data, t]);

  const expenseCategories = useMemo(() => {
    const expenses = data?.accounting?.expense_categories || [];
    return expenses.map(e => ({
      name: e.category || e.name || t('other'),
      value: e.total || e.amount || 0,
    }));
  }, [data, t]);

  /* ── Loading state ── */
  if (loading && !data) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-4">
        <Loader2 className="w-10 h-10 animate-spin text-accent-500" />
        <p className="text-sm text-gray-500 dark:text-gray-400">{t('loading')}</p>
      </div>
    );
  }

  const d = data || {};
  const ld = liveData || {};

  /* ── Sparkline component (inline SVG bars) ── */
  const Sparkline = ({ data: sparkData, color = '#3b82f6', height = 28 }) => {
    if (!sparkData || sparkData.length === 0) return null;
    const maxVal = Math.max(...sparkData.map(d => d.count), 1);
    const barWidth = Math.max(100 / sparkData.length, 8);
    return (
      <svg viewBox={`0 0 ${sparkData.length * (barWidth + 3)} ${height}`} className='w-full' style={{ height }} preserveAspectRatio='none'>
        {sparkData.map((item, i) => {
          const barH = Math.max((item.count / maxVal) * (height - 2), 2);
          return (
            <rect
              key={i}
              x={i * (barWidth + 3)}
              y={height - barH}
              width={barWidth}
              height={barH}
              rx={2}
              fill={color}
              opacity={0.4 + (item.count / maxVal) * 0.6}
            />
          );
        })}
      </svg>
    );
  };

  /* ── Activity icon mapper ── */
  const activityIcon = (action) => {
    const map = {
      create: Plus,
      update: Edit,
      delete: Trash2,
      soft_delete: Trash2,
      restore: RefreshCw,
      status_change: Activity,
      login: LogIn,
      logout: LogOut,
      export: Download,
      import: Upload,
    };
    return map[action] || Activity;
  };

  const activityColor = (action) => {
    const map = {
      create: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400',
      update: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
      delete: 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400',
      soft_delete: 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400',
      restore: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
      status_change: 'bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400',
      login: 'bg-riadah-100 text-riadah-600 dark:bg-riadah-900/30 dark:text-riadah-400',
      logout: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
      export: 'bg-teal-100 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400',
      import: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-900/30 dark:text-cyan-400',
    };
    return map[action] || 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400';
  };

  const formatTime = (dateStr) => {
    try {
      const d = new Date(dateStr);
      return d.toLocaleTimeString(locale === 'ar' ? 'ar-SA' : 'en-US', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return dateStr;
    }
  };

  const formatLastUpdated = () => {
    return lastUpdated.toLocaleTimeString(locale === 'ar' ? 'ar-SA' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  /* ── KPI Cards ── */
  const kpiCards = [
    { title: t('totalProducts'), value: d.total_products ?? 0, icon: Package, color: 'blue', sub: t('products'), path: '/products' },
    { title: t('salesOrders'), value: d.sales?.total_orders ?? 0, icon: ShoppingCart, color: 'green', sub: `${d.sales?.confirmed_orders ?? 0} ${t('confirmedOrders')}`, path: '/orders' },
    { title: t('totalSales'), value: `${fmt(d.sales?.total_sales)} ${cur}`, icon: DollarSign, color: 'yellow', sub: d.sales?.total_sales > 0 ? t('ordersTotal') : '-', path: '/orders' },
    { title: t('netProfit'), value: `${fmt(d.accounting?.net_profit)} ${cur}`, icon: d.accounting?.net_profit >= 0 ? TrendingUp : TrendingDown, color: d.accounting?.net_profit >= 0 ? 'emerald' : 'red', sub: `${fmt(d.accounting?.total_revenue)} ${t('totalRevenue')}`, path: '/reports' },
    { title: t('totalEmployees'), value: d.hr?.total_employees ?? 0, icon: Users, color: 'indigo', sub: `${t('totalSalaries')}: ${fmt(d.hr?.total_salary)} ${cur}`, path: '/employees' },
    { title: t('activeProjects'), value: d.projects?.active_projects ?? 0, icon: FolderKanban, color: 'cyan', sub: `${t('of')} ${d.projects?.total_projects ?? 0} ${t('total')}`, path: '/projects' },
    { title: t('purchases'), value: `${fmt(d.purchases?.total_purchases)} ${cur}`, icon: Truck, color: 'teal', sub: t('ordersTotal'), path: '/purchases' },
    { title: t('totalExpenses'), value: `${fmt(d.accounting?.total_expenses)} ${cur}`, icon: TrendingDown, color: 'red', sub: t('totalExpenses'), path: '/reports' },
    { title: t('pendingPayments'), value: d.payments?.pending_transactions ?? 0, icon: CreditCard, color: 'amber', sub: `${t('totalBalance')}: ${fmt(d.payments?.total_balance)} ${cur}`, path: '/payments' },
  ];

  const colorMap = {
    blue:    { bg: 'bg-riadah-50 dark:bg-riadah-900/20',    text: 'text-riadah-600 dark:text-riadah-400' },
    green:   { bg: 'bg-green-50 dark:bg-green-900/20',   text: 'text-green-600 dark:text-green-400' },
    yellow:  { bg: 'bg-yellow-50 dark:bg-yellow-900/20',  text: 'text-yellow-600 dark:text-yellow-400' },
    emerald: { bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-600 dark:text-emerald-400' },
    indigo:  { bg: 'bg-indigo-50 dark:bg-indigo-900/20',  text: 'text-indigo-600 dark:text-indigo-400' },
    cyan:    { bg: 'bg-cyan-50 dark:bg-cyan-900/20',     text: 'text-cyan-600 dark:text-cyan-400' },
    teal:    { bg: 'bg-teal-50 dark:bg-teal-900/20',     text: 'text-teal-600 dark:text-teal-400' },
    red:     { bg: 'bg-red-50 dark:bg-red-900/20',       text: 'text-red-600 dark:text-red-400' },
    violet:  { bg: 'bg-violet-50 dark:bg-violet-900/20',   text: 'text-violet-600 dark:text-violet-400' },
    purple:  { bg: 'bg-purple-50 dark:bg-purple-900/20',   text: 'text-purple-600 dark:text-purple-400' },
    rose:    { bg: 'bg-rose-50 dark:bg-rose-900/20',      text: 'text-rose-600 dark:text-rose-400' },
    amber:   { bg: 'bg-amber-50 dark:bg-amber-900/20',    text: 'text-amber-600 dark:text-amber-400' },
  };

  const quickActions = [
    { title: t('salesOrders'), icon: ShoppingCart, path: '/orders' },
    { title: t('customers'), icon: Users, path: '/customers' },
    { title: t('purchases'), icon: Truck, path: '/purchases' },
    { title: t('documents'), icon: FileText, path: '/documents' },
    { title: t('projects'), icon: FolderKanban, path: '/projects' },
    { title: t('smartAnalyticsSection'), icon: BrainCircuit, path: '/analytics', roles: ['admin', 'accountant', 'sales'] },
    { title: t('reportsCenter'), icon: BarChart3, path: '/reports-center' },
    { title: t('chartOfAccounts'), icon: BookOpen, path: '/accounts', roles: ['admin', 'accountant'] },
    { title: t('financialReports'), icon: DollarSign, path: '/reports', roles: ['admin', 'accountant'] },
    { title: t('employees'), icon: UserCog, path: '/employees', roles: ['admin'] },
  ];
  const filteredActions = quickActions.filter(a => !a.roles || a.roles.includes(user?.role));
  const recentOrders = d.sales?.recent_orders || [];

  /* ── Greeting based on time of day ── */
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return t('dash_good_morning');
    if (hour < 18) return t('dash_good_afternoon');
    return t('dash_good_evening');
  };

  /* ── Gradient map for quick stats ── */
  const gradientMap = {
    '#FF6600': { from: 'from-orange-500/10', to: 'to-red-500/10', border: 'hover:border-orange-300 dark:hover:border-orange-700/50' },
    '#10b981': { from: 'from-emerald-500/10', to: 'to-teal-500/10', border: 'hover:border-emerald-300 dark:hover:border-emerald-700/50' },
    '#ef4444': { from: 'from-red-500/10', to: 'to-pink-500/10', border: 'hover:border-red-300 dark:hover:border-red-700/50' },
    '#3b82f6': { from: 'from-blue-500/10', to: 'to-indigo-500/10', border: 'hover:border-blue-300 dark:hover:border-blue-700/50' },
  };

  /* ── Gradient icon background map ── */
  const iconGradientMap = {
    '#FF6600': 'bg-gradient-to-br from-orange-500 to-red-500',
    '#10b981': 'bg-gradient-to-br from-emerald-500 to-teal-500',
    '#ef4444': 'bg-gradient-to-br from-red-500 to-pink-500',
    '#3b82f6': 'bg-gradient-to-br from-blue-500 to-indigo-500',
  };

  /* ── Avatar initials helper ── */
  const getInitials = (name) => {
    if (!name) return '?';
    const parts = String(name).trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return parts[0][0].toUpperCase();
  };

  /* ── Quick actions gradient colors ── */
  const actionGradientColors = [
    'from-blue-500/10 to-indigo-500/10 hover:from-blue-500/20 hover:to-indigo-500/20',
    'from-emerald-500/10 to-teal-500/10 hover:from-emerald-500/20 hover:to-teal-500/20',
    'from-orange-500/10 to-amber-500/10 hover:from-orange-500/20 hover:to-amber-500/20',
    'from-violet-500/10 to-purple-500/10 hover:from-violet-500/20 hover:to-purple-500/20',
    'from-cyan-500/10 to-sky-500/10 hover:from-cyan-500/20 hover:to-sky-500/20',
    'from-rose-500/10 to-pink-500/10 hover:from-rose-500/20 hover:to-pink-500/20',
    'from-teal-500/10 to-green-500/10 hover:from-teal-500/20 hover:to-green-500/20',
    'from-amber-500/10 to-yellow-500/10 hover:from-amber-500/20 hover:to-yellow-500/20',
    'from-indigo-500/10 to-blue-500/10 hover:from-indigo-500/20 hover:to-blue-500/20',
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2.5 bg-gradient-to-r from-gray-900 via-gray-700 to-gray-900 dark:from-gray-100 dark:via-gray-300 dark:to-gray-100 bg-clip-text text-transparent">
              {t('dashboard')}
              {/* Live indicator */}
              <span className="relative flex items-center justify-center" title={`${t('liveStats')} - ${t('lastUpdated')}: ${formatLastUpdated()}`}>
                <span className="absolute inline-flex h-2.5 w-2.5 rounded-full bg-green-400 opacity-75 animate-ping" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-500" />
              </span>
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('dashboardWelcome')}</p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              <span className="font-medium bg-gradient-to-r from-accent-600 to-accent-400 dark:from-accent-400 dark:to-accent-300 bg-clip-text text-transparent">{getGreeting()}, {user?.first_name || user?.username || ''}</span>
              <span className="mx-1.5 text-gray-300 dark:text-gray-600">•</span>
              <span className="text-xs">{t('lastUpdated')}: {formatLastUpdated()}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={() => fetchDashboard(true)} disabled={refreshing}
            className="p-2 rounded-xl text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-all disabled:opacity-50 hover:shadow-sm hover:scale-105 active:scale-95">
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : 'transition-transform duration-500 hover:rotate-180'}`} />
          </button>
          <div className="flex items-center gap-1.5 bg-white/60 dark:bg-gray-800/60 backdrop-blur-md border border-gray-200/50 dark:border-gray-700/50 rounded-full px-3 py-1.5 shadow-sm">
            <Calendar className="w-3.5 h-3.5 text-gray-400" />
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
              className="px-1 py-0.5 border-0 bg-transparent dark:text-white rounded-md text-xs focus:ring-0 focus:outline-none" />
            <span className="text-gray-400 text-xs">—</span>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
              className="px-1 py-0.5 border-0 bg-transparent dark:text-white rounded-md text-xs focus:ring-0 focus:outline-none" />
            {(dateFrom || dateTo) && (
              <button onClick={() => { setDateFrom(''); setDateTo(''); }}
                className="text-xs text-accent-500 dark:text-accent-400 hover:underline px-1 font-medium">{t('clearing')}</button>
            )}
          </div>
        </div>
      </div>

      {/* ── Quick Stats Row (Live) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          {
            title: t('ordersToday'),
            value: ld.orders_today ?? d.sales?.total_orders ?? 0,
            icon: ShoppingCart,
            color: '#FF6600',
            sparkData: ld.sparkline_orders,
            sparkColor: '#FF6600',
            path: '/orders',
          },
          {
            title: t('revenueThisMonth'),
            value: `${fmt(ld.revenue_this_month ?? d.accounting?.total_revenue ?? 0)} ${cur}`,
            icon: DollarSign,
            color: '#10b981',
            sparkData: ld.sparkline_orders,
            sparkColor: '#10b981',
            path: '/reports',
          },
          {
            title: t('activeProjects'),
            value: d.projects?.active_projects ?? 0,
            icon: FolderKanban,
            color: '#ef4444',
            sparkData: null,
            sparkColor: '#8b5cf6',
            path: '/projects',
          },
          {
            title: t('pendingTasks'),
            value: ld.pending_orders ?? d.sales?.pending_orders ?? 0,
            icon: Clock,
            color: '#3b82f6',
            sparkData: null,
            sparkColor: '#3b82f6',
            path: '/orders',
          },
        ].map((card, i) => {
          const Icon = card.icon;
          const gm = gradientMap[card.color] || gradientMap['#3b82f6'];
          const ig = iconGradientMap[card.color] || iconGradientMap['#3b82f6'];
          return (
            <div key={i} onClick={() => navigate(card.path)}
              className={`relative overflow-hidden bg-white/70 dark:bg-gray-800/70 backdrop-blur-sm rounded-2xl p-3 sm:p-4 shadow-sm border border-gray-200/60 dark:border-gray-700/60 ${gm.border} hover:shadow-lg hover:-translate-y-0.5 cursor-pointer transition-all duration-300 active:scale-[0.98] group`}>
              {/* Subtle animated gradient bg */}
              <div className={`absolute inset-0 bg-gradient-to-br ${gm.from} ${gm.to} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />
              <div className="relative">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shadow-sm ${ig}`}
                    >
                      <Icon className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-white" />
                    </div>
                    <span className="text-[10px] sm:text-xs font-medium text-gray-500 dark:text-gray-400">{card.title}</span>
                  </div>
                  <span className="relative flex items-center gap-1">
                    <span className="absolute inline-flex h-1.5 w-1.5 rounded-full opacity-75 animate-ping" style={{ backgroundColor: card.color }} />
                    <span
                      className="relative text-[10px] px-2 py-0.5 rounded-full font-semibold"
                      style={{ backgroundColor: `${card.color}15`, color: card.color }}
                    >
                      {t('liveStats')}
                    </span>
                  </span>
                </div>
                <p className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-gray-100 truncate tabular-nums">{card.value}</p>
                {card.sparkData && (
                  <div className="mt-2 opacity-50 group-hover:opacity-100 transition-opacity duration-300">
                    <Sparkline data={card.sparkData} color={card.sparkColor} height={28} />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpiCards.map((card, i) => {
          const Icon = card.icon;
          const c = colorMap[card.color] || colorMap.blue;
          const isProfit = i === 3;
          const trendUp = isProfit && d.accounting?.net_profit >= 0;
          return (
            <div key={i} onClick={() => navigate(card.path)}
              className="relative overflow-hidden bg-white dark:bg-gray-800 rounded-2xl p-3 sm:p-4 shadow-sm border border-gray-200/60 dark:border-gray-700/60 hover:shadow-lg hover:-translate-y-0.5 cursor-pointer transition-all duration-300 active:scale-[0.98] group">
              {/* Subtle glow on hover */}
              <div className="absolute -inset-px rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 bg-gradient-to-br from-accent-200/30 to-transparent dark:from-accent-800/20 dark:to-transparent pointer-events-none" />
              <div className="relative">
                <div className="flex items-center justify-between mb-2">
                  <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl ${c.bg} flex items-center justify-center shadow-sm border border-white/50 dark:border-gray-700/30`}>
                    <Icon className={`w-5 h-5 sm:w-5.5 sm:h-5.5 ${c.text}`} />
                  </div>
                  {isProfit ? (
                    <span className={`flex items-center gap-0.5 text-[10px] px-2 py-1 rounded-full font-semibold ${trendUp ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'}`}>
                      {trendUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                      {trendUp ? '+' : '-'}
                    </span>
                  ) : (
                    <span className={`flex items-center gap-0.5 text-[10px] px-2 py-1 rounded-full font-medium ${c.bg} ${c.text}`}>
                      <ArrowUpRight className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <p className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 truncate mb-0.5">{card.title}</p>
                <p className="text-base sm:text-xl font-bold text-gray-900 dark:text-gray-100 truncate tabular-nums">{card.value}</p>
                <p className="text-[10px] sm:text-[11px] text-gray-500 dark:text-gray-400 mt-1 truncate">{card.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Charts Row 1: Sales + Revenue ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Sales Area Chart */}
        <div className="relative bg-white dark:bg-gray-800 rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-200/60 dark:border-gray-700/60 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-accent-500" />
              {t('monthlySales')}
            </h3>
            <button onClick={() => navigate('/orders')} className="text-[11px] text-accent-500 dark:text-accent-400 hover:text-accent-600 font-medium flex items-center gap-0.5 transition-colors">
              {t('viewAll')} <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <div className="h-56 sm:h-64">
            <ResponsiveContainer width="100%" height="100%">
              {salesData.length > 0 ? (
                <AreaChart data={salesData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                  <defs>
                    <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#374151' : '#f1f5f9'} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: isDark ? '#9CA3AF' : '#6B7280' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: isDark ? '#9CA3AF' : '#6B7280' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip isDark={isDark} locale={locale} fmt={fmt} />} />
                  <Legend content={<CustomLegend isDark={isDark} />} />
                  <Area type="monotone" dataKey={t('sales')} stroke="#3b82f6" strokeWidth={2.5} fill="url(#salesGrad)" dot={{ r: 3, fill: '#3b82f6' }} activeDot={{ r: 5, stroke: '#3b82f6', strokeWidth: 2 }} />
                  <Area type="monotone" dataKey={t('profit')} stroke="#10b981" strokeWidth={2} fill="url(#profitGrad)" dot={{ r: 2.5, fill: '#10b981' }} />
                </AreaChart>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-400 dark:text-gray-500 text-sm">{t('noData')}</div>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Revenue Donut Chart */}
        <div className="relative bg-white dark:bg-gray-800 rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-200/60 dark:border-gray-700/60 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2">
              <PieIcon className="w-4 h-4 text-accent-500" />
              {t('revenueDistribution')}
            </h3>
            <button onClick={() => navigate('/reports')} className="text-[11px] text-accent-500 dark:text-accent-400 hover:text-accent-600 font-medium flex items-center gap-0.5 transition-colors">
              {t('viewAll')} <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="w-36 h-36 sm:w-44 sm:h-44 flex-shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                {revenueData.length > 0 ? (
                  <PieChart>
                    <Pie data={revenueData} cx="50%" cy="50%" innerRadius="55%" outerRadius="80%" paddingAngle={4} dataKey="value" animationBegin={0} animationDuration={800}>
                      {revenueData.map((entry, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip isDark={isDark} locale={locale} fmt={fmt} />} />
                  </PieChart>
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-400 dark:text-gray-500 text-sm">{t('noData')}</div>
                )}
              </ResponsiveContainer>
            </div>
            <div className="space-y-3 text-sm flex-1 min-w-0">
              {revenueData.map((entry, i) => (
                <div key={i} className="flex items-center gap-2.5">
                  <div className="w-3 h-3 rounded-full flex-shrink-0 ring-2 ring-white dark:ring-gray-800" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                  <span className="text-gray-600 dark:text-gray-400 truncate flex-1 text-xs sm:text-sm">{entry.name}</span>
                  <span className="text-gray-900 dark:text-gray-100 font-bold text-xs sm:text-sm tabular-nums" dir="ltr">{fmt(Math.round(entry.value))}</span>
                </div>
              ))}
              <div className="pt-2 border-t border-gray-100 dark:border-gray-700">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-500">{t('total')}</span>
                  <span className="font-bold text-sm text-gray-900 dark:text-gray-100 tabular-nums" dir="ltr">{fmt(Math.round(revenueData.reduce((s, d) => s + d.value, 0)))}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Charts Row 2: Status + Purchases ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Order Status Bar Chart */}
        <div className="relative bg-white dark:bg-gray-800 rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-200/60 dark:border-gray-700/60 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2">
              <Activity className="w-4 h-4 text-accent-500" />
              {t('orderStatusDist')}
            </h3>
            <button onClick={() => navigate('/orders')} className="text-[11px] text-accent-500 dark:text-accent-400 hover:text-accent-600 font-medium flex items-center gap-0.5 transition-colors">
              {t('viewAll')} <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <div className="h-52 sm:h-56">
            <ResponsiveContainer width="100%" height="100%">
              {statusData.length > 0 ? (
                <BarChart data={statusData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#374151' : '#f1f5f9'} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: isDark ? '#9CA3AF' : '#6B7280' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: isDark ? '#9CA3AF' : '#6B7280' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip isDark={isDark} locale={locale} fmt={fmt} />} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} animationDuration={800}>
                    {statusData.map((entry, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-400 dark:text-gray-500 text-sm">{t('noData')}</div>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Purchases Area Chart */}
        <div className="relative bg-white dark:bg-gray-800 rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-200/60 dark:border-gray-700/60 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2">
              <Truck className="w-4 h-4 text-accent-500" />
              {t('purchases')}
            </h3>
            <button onClick={() => navigate('/purchases')} className="text-[11px] text-accent-500 dark:text-accent-400 hover:text-accent-600 font-medium flex items-center gap-0.5 transition-colors">
              {t('viewAll')} <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <div className="h-52 sm:h-56">
            <ResponsiveContainer width="100%" height="100%">
              {purchaseData.length > 0 ? (
                <AreaChart data={purchaseData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                  <defs>
                    <linearGradient id="purchaseGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#374151' : '#f1f5f9'} />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: isDark ? '#9CA3AF' : '#6B7280' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: isDark ? '#9CA3AF' : '#6B7280' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip isDark={isDark} locale={locale} fmt={fmt} />} />
                  <Area type="monotone" dataKey={t('purchases')} stroke="#06b6d4" strokeWidth={2.5} fill="url(#purchaseGrad)" dot={{ r: 3, fill: '#06b6d4' }} activeDot={{ r: 5 }} />
                </AreaChart>
              ) : (
                <div className="flex items-center justify-center h-full text-gray-400 dark:text-gray-500 text-sm">{t('noData')}</div>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* ── Charts Row 3: Payroll + Contract Status ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Payroll Distribution Bar Chart */}
        <div className="relative bg-white dark:bg-gray-800 rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-200/60 dark:border-gray-700/60 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-accent-500" />
              {t('totalSalaries')}
            </h3>
            <button onClick={() => navigate('/payroll')} className="text-[11px] text-accent-500 dark:text-accent-400 hover:text-accent-600 font-medium flex items-center gap-0.5 transition-colors">
              {t('viewAll')} <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <div className="h-52 sm:h-56">
            <ResponsiveContainer width="100%" height="100%">
              {(() => {
                const payData = d.payroll ? [
                  { name: t('paid'), value: d.payroll.total_paid_this_month || 0 },
                  { name: t('dash_pending'), value: d.payroll.pending_payments || 0 },
                  { name: t('dash_advances'), value: d.payroll.total_advances || 0 },
                ] : [];
                return payData.length > 0 ? (
                  <BarChart data={payData} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#374151' : '#f1f5f9'} />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: isDark ? '#9CA3AF' : '#6B7280' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: isDark ? '#9CA3AF' : '#6B7280' }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip isDark={isDark} locale={locale} fmt={fmt} />} />
                    <Bar dataKey="value" radius={[6, 6, 0, 0]} animationDuration={800}>
                      <Cell fill="#8b5cf6" />
                      <Cell fill="#f59e0b" />
                      <Cell fill="#06b6d4" />
                    </Bar>
                  </BarChart>
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-400 dark:text-gray-500 text-sm">{t('noData')}</div>
                );
              })()}
            </ResponsiveContainer>
          </div>
        </div>

        {/* Invoicing Status Donut Chart */}
        <div className="relative bg-white dark:bg-gray-800 rounded-2xl p-4 sm:p-5 shadow-sm border border-gray-200/60 dark:border-gray-700/60 hover:shadow-md transition-shadow duration-300">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-accent-500" />
              {t('invoiceStatus')}
            </h3>
            <button onClick={() => navigate('/invoices')} className="text-[11px] text-accent-500 dark:text-accent-400 hover:text-accent-600 font-medium flex items-center gap-0.5 transition-colors">
              {t('viewAll')} <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="w-36 h-36 sm:w-44 sm:h-44 flex-shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                {(() => {
                  const invData = d.invoicing ? [
                    { name: t('paid'), value: d.invoicing.total_paid || 0 },
                    { name: t('unpaid'), value: d.invoicing.total_unpaid || 0 },
                    { name: t('overdue'), value: d.invoicing.total_overdue || 0 },
                  ].filter(s => s.value > 0) : [];
                  return invData.length > 0 ? (
                    <PieChart>
                      <Pie data={invData} cx="50%" cy="50%" innerRadius="55%" outerRadius="80%" paddingAngle={4} dataKey="value" animationBegin={0} animationDuration={800}>
                        {invData.map((entry, i) => <Cell key={i} fill={['#10b981', '#f59e0b', '#ef4444'][i % 3]} stroke="none" />)}
                      </Pie>
                      <Tooltip content={<ChartTooltip isDark={isDark} locale={locale} fmt={fmt} />} />
                    </PieChart>
                  ) : (
                    <div className="flex items-center justify-center h-full text-gray-400 dark:text-gray-500 text-sm">{t('noData')}</div>
                  );
                })()}
              </ResponsiveContainer>
            </div>
            <div className="space-y-3 text-sm flex-1 min-w-0">
              {d.invoicing ? [
                { label: t('totalPaid'), value: fmt(d.invoicing.total_paid || 0), color: '#10b981' },
                { label: t('dash_total_unpaid'), value: fmt(d.invoicing.total_unpaid || 0), color: '#f59e0b' },
                { label: t('dash_total_overdue'), value: fmt(d.invoicing.total_overdue || 0), color: '#ef4444' },
                { label: t('totalInvoices'), value: d.invoicing.total_invoices || 0, color: '#3b82f6' },
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-2.5">
                  <div className="w-3 h-3 rounded-full flex-shrink-0 ring-2 ring-white dark:ring-gray-800" style={{ backgroundColor: item.color }} />
                  <span className="text-gray-600 dark:text-gray-400 truncate flex-1 text-xs sm:text-sm">{item.label}</span>
                  <span className="text-gray-900 dark:text-gray-100 font-bold text-xs sm:text-sm tabular-nums" dir="ltr">{typeof item.value === 'number' ? item.value : item.value}</span>
                </div>
              )) : <div className="flex items-center justify-center h-full text-gray-400 text-sm">{t('noData')}</div>}
            </div>
          </div>
        </div>
      </div>

      {/* ── Quick Summary Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: t('revenue'), value: d.accounting?.total_revenue || 0, color: 'green', icon: TrendingUp },
          { label: t('expenses'), value: d.accounting?.total_expenses || 0, color: 'red', icon: TrendingDown },
          { label: t('netProfit'), value: d.accounting?.net_profit || 0, color: 'blue', icon: DollarSign },
          { label: t('totalSalaries'), value: d.hr?.total_salary || 0, color: 'indigo', icon: Users },
        ].map((item, i) => {
          const colorClasses = {
            green: 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 border-green-200/60 dark:border-green-800/30',
            red: 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border-red-200/60 dark:border-red-800/30',
            blue: 'bg-riadah-50 dark:bg-riadah-900/20 text-riadah-700 dark:text-riadah-300 border-riadah-200/60 dark:border-riadah-800/30',
            indigo: 'bg-indigo-50 dark:bg-indigo-900/20 text-indigo-700 dark:text-indigo-300 border-indigo-200/60 dark:border-indigo-800/30',
          };
          return (
            <div key={i} className={`rounded-2xl p-3 sm:p-4 border transition-all hover:shadow-md hover:-translate-y-0.5 ${colorClasses[item.color]}`}>
              <div className="flex items-center gap-2 mb-1">
                <item.icon className="w-4 h-4" />
                <span className="text-xs font-medium">{item.label}</span>
              </div>
              <p className="text-lg sm:text-xl font-bold tabular-nums" dir="ltr">{fmt(item.value)} {cur}</p>
            </div>
          );
        })}
      </div>

      {/* ── Module Stats Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: t('totalInvoices'), value: d.invoicing?.total_invoices || 0, color: 'rose', icon: Receipt },
          { label: t('totalPayroll'), value: d.payroll?.total_paid_this_month || 0, color: 'amber', icon: Wallet },
          { label: t('pendingPayments'), value: d.payments?.pending_transactions || 0, color: 'violet', icon: CreditCard },
          { label: t('totalBalance'), value: d.payments?.total_balance || 0, color: 'purple', icon: Landmark },
        ].map((item, i) => {
          const colorClasses = {
            purple: 'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300 border-purple-200/60 dark:border-purple-800/30',
            violet: 'bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 border-violet-200/60 dark:border-violet-800/30',
            rose: 'bg-rose-50 dark:bg-rose-900/20 text-rose-700 dark:text-rose-300 border-rose-200/60 dark:border-rose-800/30',
            amber: 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-300 border-amber-200/60 dark:border-amber-800/30',
          };
          return (
            <div key={i} onClick={() => navigate(['/invoices', '/payroll', '/payments', '/payments'][i])}
              className={`rounded-2xl p-3 sm:p-4 border transition-all cursor-pointer hover:shadow-md hover:-translate-y-0.5 ${colorClasses[item.color]}`}>
              <div className="flex items-center gap-2 mb-1">
                <item.icon className="w-4 h-4" />
                <span className="text-xs font-medium">{item.label}</span>
              </div>
              <p className="text-lg sm:text-xl font-bold tabular-nums" dir="ltr">{fmt(item.value)} {cur}</p>
            </div>
          );
        })}
      </div>

      {/* ── Bottom Row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent Orders */}
        <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200/60 dark:border-gray-700/60 overflow-hidden hover:shadow-md transition-shadow duration-300">
          <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between bg-gradient-to-r from-transparent to-gray-50/50 dark:to-gray-700/30">
            <h3 className="font-semibold text-gray-800 dark:text-gray-200 text-sm flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-accent-500" />
              {t('recentOrders')}
            </h3>
            <button onClick={() => navigate('/orders')} className="text-xs text-accent-500 dark:text-accent-400 hover:text-accent-600 font-medium flex items-center gap-0.5 transition-colors">
              {t('viewAll')} <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
          {recentOrders.length > 0 ? (
            <div className="divide-y divide-gray-50 dark:divide-gray-700/50 max-h-72 overflow-y-auto">
              {recentOrders.map((order, i) => {
                const sc = STATUS_COLORS[order.status] || STATUS_COLORS.pending;
                return (
                  <div key={i} className="px-4 py-3 flex items-center justify-between hover:bg-gray-50/80 dark:hover:bg-gray-700/40 transition-colors">
                    <div className="min-w-0 flex-1 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-accent-400 to-accent-600 flex items-center justify-center flex-shrink-0 shadow-sm">
                        <span className="text-[10px] font-bold text-white">{getInitials(order.customer)}</span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">{order.order_number}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{order.customer}{order.date && ` · ${order.date}`}</p>
                      </div>
                    </div>
                    <div className="text-left mr-3 flex-shrink-0">
                      <p className="text-sm font-semibold text-gray-900 dark:text-gray-100 tabular-nums" dir="ltr">{Number(order.total || 0).toLocaleString(locale === 'ar' ? 'ar-SA' : 'en-US')}</p>
                      <span className={`inline-flex text-[10px] px-2 py-0.5 rounded-full font-medium ${sc.bg} ${sc.text}`}>{sc.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-10 text-center">
              <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-700/50 flex items-center justify-center mx-auto mb-3">
                <ShoppingCart className="w-6 h-6 text-gray-400 dark:text-gray-500" />
              </div>
              <p className="text-sm text-gray-400 dark:text-gray-500">{t('noRecentOrders')}</p>
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200/60 dark:border-gray-700/60 overflow-hidden hover:shadow-md transition-shadow duration-300">
          <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between bg-gradient-to-r from-transparent to-gray-50/50 dark:to-gray-700/30">
            <h3 className="font-semibold text-gray-800 dark:text-gray-200 text-sm flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-accent-500" /> {t('notifications')}
            </h3>
            {notifications.filter(n => !n.is_read).length > 0 && (
              <span className="bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 text-xs font-medium px-2 py-0.5 rounded-full">
                {notifications.filter(n => !n.is_read).length} {t('newNotifications')}
              </span>
            )}
          </div>
          {notifications.length > 0 ? (
            <div className="divide-y divide-gray-50 dark:divide-gray-700/50 max-h-72 overflow-y-auto">
              {notifications.slice(0, 8).map((notif, i) => (
                <div key={notif.id || i} className={`px-4 py-3 transition-colors hover:bg-gray-50/80 dark:hover:bg-gray-700/40 ${!notif.is_read ? 'bg-riadah-50/30 dark:bg-riadah-900/10' : ''}`}>
                  <div className="flex items-start gap-2">
                    <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${!notif.is_read ? 'bg-accent-500' : 'bg-gray-300 dark:bg-gray-600'}`} />
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm ${notif.is_read ? 'text-gray-600 dark:text-gray-400' : 'font-medium text-gray-900 dark:text-gray-100'}`}>
                        {notif.title || notif.message || t('notifications')}
                      </p>
                      <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-0.5">{notif.created_at}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-10 text-center">
              <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-700/50 flex items-center justify-center mx-auto mb-3">
                <BellOff className="w-6 h-6 text-gray-400 dark:text-gray-500" />
              </div>
              <p className="text-sm text-gray-400 dark:text-gray-500">{t('noNotifications')}</p>
            </div>
          )}
        </div>

        {/* Quick Actions */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200/60 dark:border-gray-700/60 p-4 hover:shadow-md transition-shadow duration-300">
          <h3 className="font-semibold text-gray-800 dark:text-gray-200 text-sm mb-3 flex items-center gap-2">
            <Zap className="w-4 h-4 text-accent-500" />
            {t('quickAccess')}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {filteredActions.map((action, i) => {
              const Icon = action.icon;
              const gradientColor = actionGradientColors[i % actionGradientColors.length];
              return (
                <button key={i} onClick={() => navigate(action.path)}
                  className={`relative overflow-hidden flex items-center gap-2.5 p-3 rounded-xl bg-gradient-to-br ${gradientColor} text-gray-700 dark:text-gray-300 hover:shadow-sm transition-all duration-300 text-xs font-medium active:scale-95 group`}>
                  <div className="w-8 h-8 rounded-lg bg-white/60 dark:bg-gray-800/60 flex items-center justify-center flex-shrink-0 shadow-sm group-hover:scale-110 transition-transform duration-300">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="truncate">{action.title}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Recent Activity Timeline ── */}
      <div className="relative bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-200/60 dark:border-gray-700/60 overflow-hidden hover:shadow-md transition-shadow duration-300">
        <div className="px-4 py-3 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between bg-gradient-to-r from-transparent to-gray-50/50 dark:to-gray-700/30">
          <h3 className="font-semibold text-gray-800 dark:text-gray-200 text-sm flex items-center gap-2">
            <Activity className="w-4 h-4 text-accent-500" />
            {t('recentActivity')}
          </h3>
          <div className="flex items-center gap-1.5">
            <span className="relative flex items-center justify-center">
              <span className="absolute inline-flex h-2 w-2 rounded-full bg-green-400 opacity-75 animate-ping" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
            </span>
            <span className="text-[10px] text-gray-400">{t('liveStats')}</span>
          </div>
        </div>
        {ld.recent_activity && ld.recent_activity.length > 0 ? (
          <div className="divide-y divide-gray-50 dark:divide-gray-700/50 max-h-80 overflow-y-auto">
            {ld.recent_activity.map((entry, i) => {
              const AIcon = activityIcon(entry.action);
              const aColor = activityColor(entry.action);
              return (
                <div key={entry.id || i} className="px-4 py-3 flex items-center gap-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 shadow-sm ${aColor}`}>
                    <AIcon className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">{entry.user}</span>
                      <span className="text-xs text-gray-400 dark:text-gray-500 flex-shrink-0">{formatTime(entry.created_at)}</span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 truncate mt-0.5">
                      {entry.action} {entry.model}{entry.object_repr ? ` — ${entry.object_repr}` : ''}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-10 text-center">
            <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-700/50 flex items-center justify-center mx-auto mb-3">
              <Activity className="w-6 h-6 text-gray-400 dark:text-gray-500" />
            </div>
            <p className="text-sm text-gray-400 dark:text-gray-500">{t('noData')}</p>
          </div>
        )}
      </div>

      {/* ── Footer ── */}
      <div className="bg-white/60 dark:bg-gray-800/60 backdrop-blur-sm rounded-2xl p-3 sm:p-4 shadow-sm border border-gray-200/50 dark:border-gray-700/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-gray-400 dark:text-gray-500">
        <div className="flex items-center gap-3 flex-wrap">
          <span>{t('erpSystem')} v5.0</span>
          <span className="hidden sm:inline">{t('user')}: {user?.username}</span>
          <span className="hidden sm:inline">{t('status')}: {user?.role_display}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-green-600 dark:text-green-400">{t('systemOnline')}</span>
        </div>
      </div>
    </div>
  );
}
