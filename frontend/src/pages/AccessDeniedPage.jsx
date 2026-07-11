/**
 * Access Denied page - shown when user tries to access a page without permission.
 * Displays current role and requested page with a home navigation button.
 */

import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { ROLE_HOME_MAP } from '../constants/roles';
import {
  ShieldX, ArrowRight, Home, LayoutDashboard, UserCog, Package,
  ShoppingCart, BookOpen, ClipboardList, Truck,
  FolderKanban, Calculator, Store, Building2, Wrench
} from 'lucide-react';

// Icon for each role
const ROLE_ICONS = {
  admin: LayoutDashboard,
  sales: ShoppingCart,
  accountant: BookOpen,
  hr: UserCog,
  purchasing: Truck,
  project_manager: FolderKanban,
};

// Section labels for each role
const ROLE_SECTIONS = {
  admin: 'denied_role_admin',
  sales: 'denied_role_sales',
  accountant: 'denied_role_accountant',
  hr: 'denied_role_hr',
  purchasing: 'denied_role_purchasing',
  project_manager: 'denied_role_pm',
};

export default function AccessDeniedPage() {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const navigate = useNavigate();

  const role = user?.role || 'unknown';
  const RoleIcon = ROLE_ICONS[role] || ShieldX;
  const homePath = ROLE_HOME_MAP[role] || '/dashboard';
  const sectionKey = ROLE_SECTIONS[role] || '';

  const goHome = () => {
    navigate(homePath, { replace: true });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-orange-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        {/* Warning icon */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-24 h-24 rounded-3xl bg-red-100 dark:bg-red-900/30 text-red-500 mb-6 shadow-lg">
            <ShieldX className="w-12 h-12" />
          </div>
          <h1 className="text-3xl font-bold text-gray-800 dark:text-white mb-2">
            {t('denied_title')}
          </h1>
          <p className="text-gray-500 dark:text-gray-400">
            {t('denied_message')}
          </p>
        </div>

        {/* Role info card */}
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-6 mb-6 border border-gray-100 dark:border-gray-700">
          <h3 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-4">
            {t('denied_permissions')}
          </h3>

          <div className="flex items-center gap-4 mb-4 p-3 bg-riadah-50 dark:bg-riadah-900/20 rounded-xl">
            <div className="w-12 h-12 rounded-xl bg-riadah-500/10 dark:bg-riadah-500/20 flex items-center justify-center">
              <RoleIcon className="w-6 h-6 text-riadah-600 dark:text-riadah-400" />
            </div>
            <div>
              <p className="font-semibold text-gray-800 dark:text-white">
                {user?.role_display || user?.username}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {sectionKey ? t(sectionKey) : ''}
              </p>
            </div>
          </div>

          {/* Tip */}
          <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl">
            <p className="text-sm text-amber-700 dark:text-amber-400">
              {t('denied_tip')}
            </p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex gap-3">
          <button
            onClick={goHome}
            className="flex-1 flex items-center justify-center gap-2 bg-accent-500 hover:bg-accent-600 dark:hover:bg-accent-700 text-white font-medium py-3 px-4 rounded-xl transition-colors shadow-lg shadow-accent-500/20"
          >
            <Home className="w-5 h-5" />
            {t('denied_go_home')}
          </button>
          <button
            onClick={() => navigate(-1)}
            className="flex items-center justify-center gap-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 font-medium py-3 px-4 rounded-xl transition-colors"
          >
            <ArrowRight className="w-5 h-5" />
            {t('back')}
          </button>
        </div>

        {/* Admin info */}
        {role === 'admin' && (
          <div className="mt-4 p-3 bg-accent-50 dark:bg-accent-900/20 border border-accent-200 dark:border-accent-800 rounded-xl text-center">
            <p className="text-sm text-accent-700 dark:text-accent-400">
              {t('denied_admin_hint')}
            </p>
            <button
              onClick={() => navigate('/permissions')}
              className="mt-2 text-sm text-accent-500 hover:text-accent-600 font-medium"
            >
              {t('denied_manage_perms')} →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}