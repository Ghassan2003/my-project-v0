/**
 * Main application layout with sidebar, header, theme toggle, language switcher.
 * Supports dark/light mode, RTL/LTR, and smooth animations.
 */
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Link, Outlet, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import {
  LayoutDashboard, User, LogOut, Menu, X, Users, Shield,
  Package, ShoppingCart, UsersRound, BookOpen, FileText,
  BarChart3, UserCog, ClipboardList, PieChart, Truck,
  FolderOpen, FolderKanban, Bell, BellOff, Check,
  ClipboardCheck, FileSpreadsheet, Database, Bug, Settings,
  Clock, Sun, Moon, Languages, ChevronDown, Video,
  Wallet, Receipt, Store, Building2, ScrollText, Landmark, ExternalLink,
  Calculator, Gavel, ShieldCheck, Globe2, Wrench, HeartHandshake, Search, TrendingUp,
  Rocket, BrainCircuit, AlertTriangle, UserCircle,
  UserPlus, GraduationCap, Network, Bot, MessageSquare,
  Layers, Flag, GanttChart,
  CircleDot, LogIn, CalendarDays,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { notificationsAPI } from '../api';
import { useWebSocket } from '../hooks/useWebSocket';
import ChatWidget from './ChatWidget';
import ScrollToTop from './ScrollToTop';

export default function MainLayout() {
  const { user, logout, hasPermission, getDefaultRoute, getDashboardName } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const { t, locale, toggleLocale, isRTL } = useI18n();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => localStorage.getItem('erp_sidebar_collapsed') === 'true'
  );
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredItem, setHoveredItem] = useState(null);
  const searchRef = useRef(null);
  const sidebarRef = useRef(null);
  const location = useLocation();
  const { isConnected, lastMessage } = useWebSocket('notifications/');

  // Prevent hydration mismatch
  useEffect(() => { setMounted(true); }, []);

  // Fetch notifications with caching
  useEffect(() => {
    const fetchNotifs = async () => {
      try {
        const [countRes, listRes] = await Promise.all([
          notificationsAPI.unreadCount(),
          notificationsAPI.list(),
        ]);
        setUnreadCount(countRes.data.count || countRes.data.unread_count || 0);
        const notifData = listRes.data.results || (Array.isArray(listRes.data) ? listRes.data : []);
        setNotifications(notifData.slice(0, 8));
      } catch (error) {
        if (process.env.NODE_ENV === 'development') {
          console.error('Error:', error);
        }
      }
    };
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 60000);
    return () => clearInterval(interval);
  }, []);

  // Handle real-time WebSocket notification messages
  useEffect(() => {
    if (lastMessage?.type === 'notification') {
      setUnreadCount(prev => prev + 1);
      setNotifications(prev => [lastMessage.data, ...prev].slice(0, 8));
      // Optional: show a browser notification
      if (Notification.permission === 'granted') {
        new Notification(lastMessage.data.title || t('layout_newNotification'), {
          body: lastMessage.data.message || '',
          icon: '/logo.png',
        });
      }
    }
    if (lastMessage?.type === 'unread_count') {
      setUnreadCount(lastMessage.data.count || 0);
    }
  }, [lastMessage]);

  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    toast.success(t('layout_loggedOut'));
    navigate('/login', { replace: true });
  };

  // Close search on click outside
  const handleClickOutside = useCallback((e) => {
    if (searchRef.current && !searchRef.current.contains(e.target)) {
      setSearchExpanded(false);
      setSearchQuery('');
    }
    // Close notification dropdown on click outside
    if (!e.target.closest('[data-notif-container]')) {
      setNotifOpen(false);
    }
  }, []);

  useEffect(() => {
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [handleClickOutside]);

  const navSections = useMemo(() => [
    {
      title: t('main'),
      items: [
        { name: t('main'), path: '/dashboard', icon: LayoutDashboard, roles: ['admin', 'sales', 'accountant', 'hr', 'purchasing', 'project_manager'] },
      ],
    },
    {
      title: t('sales'),
      items: [
        { name: t('salesOrders'), path: '/orders', icon: ShoppingCart, roles: ['admin', 'sales', 'accountant'] },
        { name: t('customers'), path: '/customers', icon: UsersRound, roles: ['admin', 'sales', 'accountant'] },
        { name: t('manageProducts'), path: '/products', icon: Package, roles: ['admin', 'sales', 'accountant'] },
      ],
    },
    {
      title: t('accounting'),
      items: [
        { name: t('chartOfAccounts'), path: '/accounts', icon: BookOpen, roles: ['admin', 'accountant'] },
        { name: t('journalEntries'), path: '/journal-entries', icon: FileText, roles: ['admin', 'accountant'] },
        { name: t('financialReports'), path: '/reports', icon: BarChart3, roles: ['admin', 'accountant', 'sales'] },
        { name: t('fiscalClosure'), path: '/fiscal-closure', icon: ClipboardCheck, roles: ['admin', 'accountant'] },
        { name: t('branches'), path: '/branches', icon: Building2, roles: ['admin', 'accountant'] },
        { name: t('currencies'), path: '/currencies', icon: Globe2, roles: ['admin', 'accountant'] },
        { name: t('costAllocation'), path: '/cost-allocation', icon: PieChart, roles: ['admin', 'accountant'] },
      ],
    },
    {
      title: t('hr'),
      items: [
        { name: t('employees'), path: '/employees', icon: UserCog, roles: ['admin', 'hr'] },
        { name: t('departments'), path: '/departments', icon: Building2, roles: ['admin', 'hr'] },
        { name: t('attendance'), path: '/attendance', icon: ClipboardList, roles: ['admin', 'hr'] },
        { name: t('shifts'), path: '/shifts', icon: Clock, roles: ['admin', 'hr'] },
        { name: t('performance'), path: '/performance', icon: TrendingUp, roles: ['admin', 'hr'] },
        { name: t('payroll'), path: '/payroll', icon: Wallet, roles: ['admin', 'accountant', 'hr'] },
        { name: t('recruitment'), path: '/recruitment', icon: UserPlus, roles: ['admin', 'hr'] },
        { name: t('training'), path: '/training', icon: GraduationCap, roles: ['admin', 'hr'] },
        { name: t('orgChart'), path: '/org-chart', icon: Network, roles: ['admin', 'hr', 'sales', 'project_manager'] },
        { name: t('qualifications'), path: '/hr/qualifications', icon: GraduationCap, roles: ['admin', 'hr'] },
        { name: t('employeeFinances'), path: '/hr/finances', icon: Wallet, roles: ['admin', 'hr', 'accountant'] },
        { name: t('benefits'), path: '/hr/benefits', icon: Shield, roles: ['admin', 'hr'] },
        { name: t('hrReports'), path: '/hr/reports', icon: BarChart3, roles: ['admin', 'hr', 'accountant'] },
      ],
    },
    {
      title: t('purchasesAndProjects'),
      items: [
        { name: t('purchases'), path: '/purchases', icon: Truck, roles: ['admin', 'sales', 'accountant', 'purchasing'] },
        { name: t('purchaseRequisitions'), path: '/purchase-requisitions', icon: ClipboardList, roles: ['admin', 'purchasing'] },
        { name: t('projects'), path: '/projects', icon: FolderKanban, roles: ['admin', 'sales', 'accountant', 'project_manager'] },
        { name: t('projectPhases'), path: '/projects/phases', icon: Layers, roles: ['admin', 'project_manager'] },
        { name: t('projectMilestones'), path: '/projects/milestones', icon: Flag, roles: ['admin', 'project_manager'] },
        { name: t('timeTracking'), path: '/projects/time', icon: Clock, roles: ['admin', 'project_manager', 'hr'] },
        { name: t('projectContracts'), path: '/projects/contracts', icon: FileText, roles: ['admin', 'project_manager', 'accountant'] },
        { name: t('projectGantt'), path: '/projects/gantt', icon: GanttChart, roles: ['admin', 'project_manager'] },
        { name: t('documents'), path: '/documents', icon: FolderOpen, roles: ['admin', 'sales', 'accountant', 'hr', 'purchasing', 'project_manager'] },
      ],
    },
    {
      title: t('finance'),
      items: [
        { name: t('invoicing'), path: '/invoicing', icon: Receipt, roles: ['admin', 'accountant', 'sales'] },
        { name: t('payments'), path: '/payments', icon: Landmark, roles: ['admin', 'accountant'] },
      ],
    },
    {
      title: t('operationsSection'),
      items: [
        { name: t('importExport'), path: '/import-export', icon: Globe2, roles: ['admin', 'purchasing'] },
        { name: t('pos'), path: '/pos', icon: Calculator, roles: ['admin', 'sales'] },
      ],
    },
    {
      title: t('tenders'),
      items: [
        { name: t('tenders'), path: '/tenders', icon: Gavel, roles: ['admin', 'project_manager'] },
      ],
    },
    {
      title: t('layout_opsMaintenance'),
      items: [
        { name: t('equipMaint'), path: '/equip-maint', icon: Wrench, roles: ['admin'] },
      ],
    },
    {
      title: t('crmSection'),
      items: [
        { name: t('crm'), path: '/crm', icon: HeartHandshake, roles: ['admin', 'sales'] },
      ],
    },
    {
      title: t('complianceSection'),
      items: [
        { name: t('analytics'), path: '/analytics', icon: TrendingUp, roles: ['admin', 'accountant', 'sales'] },
      ],
    },
    {
      title: t('smartAnalyticsSection'),
      items: [
        { name: t('salesForecasting'), path: '/analytics/forecasting', icon: BrainCircuit, roles: ['admin', 'accountant', 'sales'] },
        { name: t('anomalyDetectionNav'), path: '/analytics/anomalies', icon: AlertTriangle, roles: ['admin', 'accountant', 'sales'] },
        { name: t('customerInsightsNav'), path: '/analytics/customers', icon: UserCircle, roles: ['admin', 'accountant', 'sales'] },
        { name: t('crmAnalyticsNav'), path: '/crm/analytics', icon: HeartHandshake, roles: ['admin', 'sales'] },
      ],
    },
    {
      title: t('layout_aiAssistant'),
      items: [
        { name: t('layout_aiAssistant'), path: '/chatbot', icon: Bot, roles: ['admin', 'sales', 'accountant', 'hr', 'purchasing', 'project_manager'] },
      ],
    },
    {
      title: t('reports'),
      items: [
        { name: t('comprehensiveReport'), path: '/final-report', icon: PieChart, roles: ['admin', 'accountant'] },
        { name: t('advancedReports'), path: '/advanced-reports', icon: BarChart3, roles: ['admin', 'accountant', 'sales'] },
      ],
    },
    {
      title: t('startupFinance'),
      items: [
        { name: t('founderDashboard'), path: '/founder-dashboard', icon: Rocket, roles: ['admin', 'accountant'] },
      ],
    },
    {
      title: t('admin'),
      items: [
        { name: t('notifications'), path: '/notifications', icon: Bell, roles: ['admin', 'sales', 'accountant', 'hr', 'purchasing', 'project_manager'] },
        { name: t('profile'), path: '/profile', icon: User, roles: ['admin', 'sales', 'accountant', 'hr', 'purchasing', 'project_manager'] },
        { name: t('users'), path: '/users', icon: Users, roles: ['admin'] },
        { name: t('videoInstructions'), path: '/video-instructions', icon: Video, roles: ['admin', 'sales', 'accountant', 'hr', 'purchasing', 'project_manager'] },
      ],
    },
    {
      title: t('system'),
      items: [
        { name: t('auditLog'), path: '/audit-log', icon: ClipboardCheck, roles: ['admin'], permission: 'auditlog_view' },
        { name: t('permissions'), path: '/permissions', icon: Shield, roles: ['admin'], permission: 'permissions_view' },
        { name: t('reportsCenter'), path: '/reports-center', icon: FileSpreadsheet, roles: ['admin', 'accountant', 'sales'], permission: 'reports_view' },
      ],
    },
    {
      title: t('maintenance'),
      items: [
        { name: t('backup'), path: '/backup', icon: Database, roles: ['admin'], permission: 'backup_manage' },
        { name: t('errorLog'), path: '/error-log', icon: Bug, roles: ['admin'] },
        { name: t('systemSettings'), path: '/system-settings', icon: Settings, roles: ['admin'] },
        { name: t('cronJobs'), path: '/cron-jobs', icon: Clock, roles: ['admin'] },
      ],
    },
  ], [locale, user?.role, hasPermission]);

  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/');

  if (!mounted) return null;

  const sidebarWidth = sidebarCollapsed ? 'w-20' : 'w-64';

  return (
    <div className={`flex h-screen bg-gray-100 dark:bg-gray-900 transition-colors duration-300`} dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden animate-fade-in"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        ref={sidebarRef}
        className={`fixed inset-y-0 ${isRTL ? 'right-0' : 'left-0'} z-50 ${sidebarWidth} sidebar-glass text-white transform transition-all duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0 overflow-y-auto overflow-x-hidden sidebar-scroll ${
          sidebarOpen ? 'translate-x-0' : (isRTL ? 'translate-x-full' : '-translate-x-full')
        } ${sidebarCollapsed ? 'lg:w-20' : 'lg:w-64'}`}
      >
        {/* Sidebar header */}
        <div className="flex items-center justify-between h-16 px-4 bg-black/10 dark:bg-black/20 sticky top-0 z-10 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative">
              <img src="/logo.png" alt="RIADAH" className="w-9 h-9 object-contain flex-shrink-0 drop-shadow-lg" />
            </div>
            {!sidebarCollapsed && (
              <div className="flex flex-col min-w-0">
                <span className="text-lg font-bold truncate animate-fade-in tracking-wider leading-tight">
                  RIADAH
                </span>
                <span className="text-[9px] font-semibold text-gray-700 dark:text-gray-500 uppercase tracking-[0.2em] font-medium">{t('layout_erpSubtitle')}</span>
              </div>
            )}
          </div>
          <button
            onClick={() => { setSidebarOpen(false); }}
            className="lg:hidden text-white/70 hover:text-white hover:bg-white/10 p-1.5 rounded-xl transition-all duration-200 min-h-[44px] min-w-[44px] flex items-center justify-center hover:scale-110"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User card */}
        {!sidebarCollapsed && (
          <div className="px-4 py-3.5 animate-fade-in">
            <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-white/[0.06] dark:bg-white/[0.03] border border-white/[0.08] hover:bg-white/[0.1] transition-all duration-300">
              <div className="relative flex-shrink-0">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-accent-400 via-accent-500 to-riadah-400 flex items-center justify-center text-sm font-bold shadow-lg ring-2 ring-white/20">
                  {user?.first_name?.[0] || user?.username?.[0] || t('layout_defaultInitial')}
                </div>
                {/* Online status dot */}
                <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-400 rounded-full border-2 border-riadah-800 dark:border-gray-900 shadow-sm">
                  <div className="w-full h-full bg-emerald-400 rounded-full animate-ping opacity-40" />
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate text-white">{user?.first_name || user?.username}</p>
                <p className="text-[11px] text-gray-600 dark:text-gray-400 truncate mt-0.5">{user?.role_display}</p>
              </div>
            </div>
          </div>
        )}

        {/* Collapsed mode user avatar */}
        {sidebarCollapsed && (
          <div className="flex justify-center py-3 px-2">
            <div className="relative">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-accent-400 via-accent-500 to-riadah-400 flex items-center justify-center text-sm font-bold shadow-lg ring-2 ring-white/20">
                {user?.first_name?.[0] || user?.username?.[0] || t('layout_defaultInitial')}
              </div>
              <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border-2 border-riadah-800 dark:border-gray-900" />
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav className="mt-1 px-2 space-y-2 pb-4">
          {navSections.map((section) => {
            const visibleItems = section.items.filter(item => {
              if (!item.roles.includes(user?.role)) return false;
              if (item.permission && !hasPermission(item.permission)) return false;
              return true;
            });
            if (visibleItems.length === 0) return null;
            return (
              <div key={section.title} className="animate-fade-in">
                {/* Section header with separator line */}
                {!sidebarCollapsed ? (
                  <div className="flex items-center gap-3 px-3 pt-2 pb-1">
                    <span className="text-[10px] font-semibold text-gray-700 dark:text-gray-500 uppercase tracking-[0.15em] whitespace-nowrap">
                      {section.title}
                    </span>
                    <div className="flex-1 h-px bg-gradient-to-r from-white/[0.08] to-transparent dark:from-white/[0.04]" />
                  </div>
                ) : (
                  <div className="flex justify-center py-1.5">
                    <div className="w-6 h-px bg-white/[0.08]" />
                  </div>
                )}
                <div className="space-y-0.5 mt-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = isActive(item.path);
                    return (
                      <div
                        key={item.path}
                        className="relative"
                        onMouseEnter={() => setHoveredItem(item.path)}
                        onMouseLeave={() => setHoveredItem(null)}
                      >
                        <Link
                          to={item.path}
                          onClick={() => setSidebarOpen(false)}
                          className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group overflow-hidden ${
                            sidebarCollapsed ? 'justify-center' : ''
                          } ${
                            active
                              ? 'sidebar-item-active text-white'
                              : 'text-gray-700 hover:text-white dark:text-gray-300 dark:hover:text-gray-200'
                          }`}
                        >
                          {/* Hover slide-in highlight */}
                          {!active && (
                            <div className={`absolute inset-0 bg-gradient-to-r ${isRTL ? 'from-white/[0.08]' : 'from-white/[0.08]'} to-transparent dark:from-white/[0.03] dark:to-transparent rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
                          )}
                          {/* Active gradient left/right border indicator */}
                          {active && (
                            <div className={`absolute ${isRTL ? 'right-0' : 'left-0'} top-2 bottom-2 w-[3px] rounded-full bg-gradient-to-b from-accent-400 via-accent-500 to-accent-600 shadow-lg shadow-accent-500/30`} />
                          )}
                          <Icon className={`w-5 h-5 flex-shrink-0 transition-all duration-200 group-hover:scale-110 ${active ? 'text-accent-400 drop-shadow-[0_0_6px_rgba(255,102,0,0.4)]' : ''}`} />
                          {!sidebarCollapsed && <span className="truncate relative z-10">{item.name}</span>}
                          {active && !sidebarCollapsed && (
                            <div className={`flex items-center gap-1 ${isRTL ? 'mr-auto' : 'ml-auto'} relative z-10`}>
                              <CircleDot className="w-3 h-3 text-accent-500" />
                            </div>
                          )}
                        </Link>
                        {/* Collapsed mode tooltip */}
                        {sidebarCollapsed && hoveredItem === item.path && (
                          <div className={`sidebar-tooltip visible ${isRTL ? 'bg-riadah-800' : 'bg-riadah-800'} text-white shadow-xl border border-white/10`}>
                            {item.name}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Sidebar footer */}
        <div className="sticky bottom-0 bg-black/20 dark:bg-black/30 backdrop-blur-md border-t border-white/[0.06] p-3 mt-2">
          {/* Collapse button (desktop) */}
<button
             onClick={() => { const v = !sidebarCollapsed; setSidebarCollapsed(v); localStorage.setItem('erp_sidebar_collapsed', String(v)); }}
             className="hidden lg:flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm text-gray-600 dark:text-gray-400 hover:bg-white/[0.08] hover:text-white transition-all duration-200 mb-1 group"
           >
             <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${sidebarCollapsed ? '-rotate-90' : ''} group-hover:scale-110`} />
             {!sidebarCollapsed && <span className="font-medium">{t('layout_collapseSidebar')}</span>}
           </button>
          {/* Logout */}
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-medium text-red-300/80 hover:bg-gradient-to-r hover:from-red-500/20 hover:to-red-600/10 hover:text-red-200 transition-all duration-300 group border border-transparent hover:border-red-500/20"
          >
            <LogOut className="w-5 h-5 flex-shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:scale-110" />
            {!sidebarCollapsed && <span>{t('logout')}</span>}
          </button>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Header */}
        <header className="relative h-16 header-glass flex items-center justify-between px-4 lg:px-6 z-30 transition-colors duration-300">
          {/* Subtle gradient line at top */}
          <div className="header-gradient-line" />

          {/* Mobile menu button */}
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-all duration-200 min-w-[44px] min-h-[44px] flex items-center justify-center hover:scale-105 active:scale-95"
          >
            <Menu className="w-6 h-6" />
          </button>

          <div className="flex items-center gap-1.5 lg:gap-2.5">
            {/* Search bar (expandable) */}
            <div ref={searchRef} className="flex items-center">
              <button
                onClick={() => setSearchExpanded(!searchExpanded)}
                className="p-2.5 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-all duration-300 hover:scale-105 active:scale-95 min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <Search className="w-5 h-5" />
              </button>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('search')}
                className={`search-input ${searchExpanded ? 'expanded' : ''} h-9 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-200 outline-none focus:border-accent-500 focus:ring-2 focus:ring-accent-500/20 transition-all`}
                dir="auto"
              />
            </div>

            {/* Theme Toggle with smooth rotation */}
            <button
              onClick={toggleTheme}
              className="relative p-2.5 rounded-xl text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-all duration-500 hover:scale-105 active:scale-95 min-w-[44px] min-h-[44px]"
              title={isDark ? t('lightMode') : t('darkMode')}
            >
              <div className={`transition-transform duration-500 ease-in-out ${isDark ? 'rotate-180' : 'rotate-0'}`}>
                {isDark ? (
                  <Moon className="w-5 h-5 text-accent-400 drop-shadow-[0_0_4px_rgba(255,102,0,0.3)]" />
                ) : (
                  <Sun className="w-5 h-5 text-amber-500" />
                )}
              </div>
            </button>

            {/* Language Toggle - Pill style */}
            <button
              onClick={toggleLocale}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-full text-sm font-medium text-gray-600 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-all duration-300 hover:scale-105 active:scale-95 border border-gray-200 dark:border-gray-700 shadow-sm min-h-[44px]"
              title={t('language')}
            >
              <Languages className="w-4 h-4 text-accent-500" />
              <span className="hidden sm:inline font-semibold">{t('layout_switchLangTo')}</span>
            </button>

            {/* WebSocket connection indicator */}
            <div className="relative" title={isConnected ? t('layout_connected') : t('layout_disconnected')}>
              <span className={`block w-2.5 h-2.5 rounded-full transition-all duration-300 ${isConnected ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]' : 'bg-gray-400'}`} />
            </div>

            {/* Notification bell */}
            <div className="relative" data-notif-container>
              <button
                onClick={() => setNotifOpen(!notifOpen)}
                className="relative p-2.5 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-xl transition-all duration-300 hover:scale-105 active:scale-95 min-w-[44px] min-h-[44px]"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -left-0.5 w-5 h-5 bg-gradient-to-br from-red-500 to-red-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-lg notif-badge-pulse">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Notifications dropdown */}
              {notifOpen && (
                <div className={`absolute ${isRTL ? 'left-0' : 'right-0'} top-full mt-2 w-80 bg-white dark:bg-gray-800 rounded-2xl shadow-2xl border border-gray-200/80 dark:border-gray-700/80 z-50 overflow-hidden animate-fade-in-down`}>
                  {/* Dropdown header with gradient */}
                  <div className="relative px-5 py-3.5 border-b border-gray-100 dark:border-gray-700/50">
                    <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent-500 to-riadah-500 rounded-t-2xl" />
                    <h4 className="font-bold text-gray-800 dark:text-gray-100 text-sm flex items-center gap-2">
                      <Bell className="w-4 h-4 text-accent-500" /> {t('notifications')}
                    </h4>
                    {unreadCount > 0 && (
                      <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-0.5">{unreadCount} {t('layout_unreadCount')}</p>
                    )}
                    <div className="absolute top-4 right-5">
                      {unreadCount > 0 && (
                        <button
                          onClick={async (e) => {
                            e.stopPropagation();
                            try {
                              await notificationsAPI.markAllRead();
                              setUnreadCount(0);
                              setNotifications(notifications.map(n => ({ ...n, is_read: true })));
                            } catch (error) {
                              if (process.env.NODE_ENV === 'development') { console.error('Error:', error); }
                            }
                          }}
                          className="text-[11px] text-accent-500 hover:text-accent-600 font-semibold flex items-center gap-1 hover:underline transition-colors"
                        >
                          <Check className="w-3 h-3" /> {t('markAllRead')}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-gray-50 dark:divide-gray-700/50">
                    {notifications.length > 0 ? notifications.map((notif, i) => (
                      <div
                        key={notif.id || i}
                        className={`px-5 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer ${!notif.is_read ? 'bg-accent-50/40 dark:bg-accent-900/5' : ''}`}
                        onClick={async () => {
                          if (!notif.is_read) {
                            try {
                              await notificationsAPI.markRead(notif.id);
                              setUnreadCount(prev => Math.max(0, prev - 1));
                              setNotifications(notifications.map(n => n.id === notif.id ? { ...n, is_read: true } : n));
                            } catch (error) {
                              if (process.env.NODE_ENV === 'development') { console.error('Error:', error); }
                            }
                          }
                        }}
                      >
                        <div className="flex items-start gap-3">
                          {!notif.is_read && (
                            <div className="w-2 h-2 rounded-full bg-accent-500 flex-shrink-0 mt-1.5 shadow-sm shadow-accent-500/50" />
                          )}
                          <div className={!notif.is_read ? (isRTL ? 'mr-1' : 'ml-1') : ''}>
                            <p className={`text-[13px] leading-relaxed ${notif.is_read ? 'text-gray-500 dark:text-gray-400' : 'font-semibold text-gray-800 dark:text-gray-100'}`}>
                              {notif.title || notif.message || ''}
                            </p>
                            <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">{notif.created_at}</p>
                          </div>
                        </div>
                      </div>
                    )) : (
                      <div className="p-8 text-center">
                        <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center mx-auto mb-3">
                          <BellOff className="w-5 h-5 text-gray-400 dark:text-gray-500" />
                        </div>
                        <p className="text-sm text-gray-400 dark:text-gray-500 font-medium">{t('noNotifications')}</p>
                      </div>
                    )}
                  </div>
                  <div className="border-t border-gray-100 dark:border-gray-700/50 px-5 py-2.5 bg-gray-50/50 dark:bg-gray-800/50">
                    <Link
                      to="/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="flex items-center justify-center gap-1.5 text-sm text-accent-500 dark:text-accent-400 hover:text-accent-600 dark:hover:text-accent-300 font-semibold py-1 transition-colors"
                    >
                      {t('viewAll')}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Date display - card style */}
            <div className="hidden md:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gray-100/80 dark:bg-gray-800/80 border border-gray-200/60 dark:border-gray-700/40 shadow-sm">
              <CalendarDays className="w-4 h-4 text-accent-500" />
              <span className="text-[13px] font-medium text-gray-600 dark:text-gray-300">
                {new Date().toLocaleDateString(locale === 'ar' ? 'ar-SA' : 'en-US', {
                  weekday: 'short', year: 'numeric', month: 'short', day: 'numeric',
                })}
              </span>
            </div>
          </div>
        </header>

        {/* Page content with animation */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6 pb-20 md:pb-6 bg-gray-50 dark:bg-gray-900 transition-colors duration-300">
          <div key={location.pathname} className="animate-page-enter">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation - Role-based */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 md:hidden mobile-nav-glass border-t border-gray-200/60 dark:border-gray-700/40 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] dark:shadow-[0_-4px_20px_rgba(0,0,0,0.25)]">
        {/* Safe area spacer for iOS */}
        <div className="flex items-end justify-around px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))]">
          {[
            { name: t('dashboard'), path: '/dashboard', icon: LayoutDashboard, roles: ['admin', 'sales', 'accountant', 'hr', 'purchasing', 'project_manager'] },
            { name: t('manageProducts'), path: '/products', icon: Package, roles: ['admin', 'sales', 'accountant'] },
            { name: t('salesOrders'), path: '/orders', icon: ShoppingCart, roles: ['admin', 'sales', 'accountant'] },
            { name: t('purchases'), path: '/purchases', icon: Truck, roles: ['admin', 'sales', 'accountant', 'purchasing'] },
            { name: t('employees'), path: '/employees', icon: UserCog, roles: ['admin', 'hr'] },
            { name: t('projects'), path: '/projects', icon: FolderKanban, roles: ['admin', 'sales', 'accountant', 'project_manager'] },
            { name: t('profile'), path: '/profile', icon: User, roles: ['admin', 'sales', 'accountant', 'hr', 'purchasing', 'project_manager'] },
          ].filter(item => item.roles.includes(user?.role)).slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`relative flex flex-col items-center justify-center min-w-[56px] py-1.5 rounded-2xl text-[10px] font-semibold transition-all duration-300 active:scale-90 ${
                  active
                    ? 'text-accent-600 dark:text-accent-400'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                }`}
              >
                {/* Active icon background gradient */}
                <div className={`relative flex items-center justify-center w-10 h-7 rounded-xl transition-all duration-300 ${
                  active
                    ? 'bg-gradient-to-b from-accent-500/15 to-accent-600/5 shadow-sm'
                    : 'hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}>
                  <Icon className={`w-5 h-5 transition-all duration-300 ${active ? 'text-accent-500 dark:text-accent-400 drop-shadow-[0_0_4px_rgba(255,102,0,0.25)] scale-110' : ''}`} />
                  {/* Active indicator dot */}
                  {active && (
                    <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-accent-500 shadow-sm shadow-accent-500/50" />
                  )}
                </div>
                <span className={`mt-1 truncate max-w-[64px] text-center leading-tight transition-colors duration-300 ${active ? 'font-bold' : ''}`}>{item.name}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Floating Chat Widget */}
      <ChatWidget />

      {/* Scroll To Top Button + Reading Progress */}
      <ScrollToTop />
    </div>
  );
}
