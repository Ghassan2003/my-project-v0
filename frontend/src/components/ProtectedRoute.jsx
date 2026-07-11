/**
 * ProtectedRoute — Frontend route guard.
 * 
 * ⚠️ IMPORTANT: These guards are for UX only. The backend MUST enforce
 * all authorization checks independently. Never rely solely on frontend
 * route protection for security.
 * 
 * Supports:
 * - Authentication check (isAuthenticated)
 * - Role check (roles)
 * - Detailed permission check (permission)
 */

import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { ROLE_HOME_MAP } from '../constants/roles';
import LoadingSpinner from './LoadingSpinner';
import { ShieldX, Home, ArrowRight } from 'lucide-react';

// تسميات الأدوار (مفاتيح ترجمة)
const ROLE_LABELS = {
  admin: 'protect_role_admin',
  sales: 'protect_role_sales',
  accountant: 'protect_role_accountant',
  hr: 'protect_role_hr',
  purchasing: 'protect_role_purchasing',
  project_manager: 'protect_role_project_manager',
  warehouse: 'protect_role_warehouse',
};

export default function ProtectedRoute({ children, roles = [], permission = null }) {
  const { isAuthenticated, loading, user, hasPermission } = useAuth();
  const location = useLocation();

  // 1. جاري التحميل
  if (loading) {
    return <LoadingSpinner />;
  }

  // 2. غير مصادق - إعادة لتسجيل الدخول مع حفظ المسار المطلوب
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  // 3. التحقق من الدور
  if (roles.length > 0 && !roles.includes(user?.role)) {
    return (
      <AccessDeniedInline
        userRole={user?.role}
        homePath={ROLE_HOME_MAP[user?.role] || '/dashboard'}
      />
    );
  }

  // 4. التحقق من الصلاحية التفصيلية
  if (permission && !hasPermission(permission)) {
    return (
      <AccessDeniedInline
        userRole={user?.role}
        homePath={ROLE_HOME_MAP[user?.role] || '/dashboard'}
        requiredPermission={permission}
      />
    );
  }

  // 5. كل شيء على ما يرام - عرض المحتوى
  return children;
}

/**
 * مكون داخلي يعرض رسالة "وصول مرفوض" مباشرة بدون إعادة توجيه.
 * يوضح للمستخدم سبب الرفض ويوفر زر العودة للواجهة الرئيسية الخاصة بدوره.
 */
function AccessDeniedInline({ userRole, homePath, requiredPermission }) {
  const navigate = useNavigate();
  const { t } = useI18n();

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md text-center">
        {/* أيقونة التحذير */}
        <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-red-100 dark:bg-red-900/30 text-red-500 mb-6 shadow-lg">
          <ShieldX className="w-10 h-10" />
        </div>

        <h2 className="text-2xl font-bold text-gray-800 dark:text-white mb-2">
          {t('protect_accessDenied')}
        </h2>
        <p className="text-gray-500 dark:text-gray-400 mb-6">
          {t('protect_noPermission')}
        </p>

        {/* معلومات الدور */}
        <div className="bg-gray-50 dark:bg-gray-800 rounded-xl p-4 mb-6 border border-gray-100 dark:border-gray-700">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {t('protect_yourRole')}{' '}
            <span className="font-semibold text-gray-800 dark:text-white">
              {t(ROLE_LABELS[userRole]) || userRole}
            </span>
          </p>
          {requiredPermission && (
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              {t('protect_requiredPermission')}{' '}
              <span className="font-mono bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 px-2 py-0.5 rounded text-xs">
                {requiredPermission}
              </span>
            </p>
          )}
        </div>

        {/* نصيحة */}
        <div className="p-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl mb-6">
          <p className="text-sm text-amber-700 dark:text-amber-400">
            {t('protect_contactAdmin')}
          </p>
        </div>

        {/* أزرار */}
        <div className="flex gap-3 justify-center">
          <button
            onClick={() => navigate(homePath, { replace: true })}
            className="flex items-center gap-2 bg-accent-500 hover:bg-accent-600 dark:hover:bg-accent-700 text-white font-medium py-2.5 px-5 rounded-xl transition-colors shadow-lg shadow-accent-500/20"
          >
            <Home className="w-4 h-4" />
            {t('protect_goHome')}
          </button>
          <button
            onClick={() => navigate(-1)}
            className="flex items-center gap-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 font-medium py-2.5 px-5 rounded-xl transition-colors"
          >
            <ArrowRight className="w-4 h-4" />
            {t('protect_back')}
          </button>
        </div>
      </div>
    </div>
  );
}
