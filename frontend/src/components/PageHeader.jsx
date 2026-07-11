/**
 * PageHeader - مكون رأس الصفحة القابل لإعادة الاستخدام.
 * يدعم: الأيقونة، الوصف، الإجراءات، مسار التنقل، الوضع الداكن، RTL.
 */

import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Home } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

export default function PageHeader({
  title,
  description,
  icon: Icon,
  actions,
  breadcrumbs = [],
}) {
  const { t, isRTL } = useI18n();

  // RTL: chevron should point left instead of right
  const SeparatorIcon = isRTL ? ChevronLeft : ChevronRight;

  return (
    <div className="animate-fade-in-down relative">
      {/* Gradient accent line at the top */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-accent-500 via-accent-400 to-accent-600 rounded-full" />

      {/* Breadcrumbs */}
      {breadcrumbs.length > 0 && (
        <nav className="mb-4" aria-label="Breadcrumb">
          <ol className="flex items-center gap-1 text-sm">
            <li>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1 text-gray-400 dark:text-gray-500 hover:text-accent-500 dark:hover:text-accent-400 transition-colors duration-200"
              >
                <Home className="w-3.5 h-3.5" />
                {t('home')}
              </Link>
            </li>
            {breadcrumbs.map((crumb, index) => (
              <li key={index} className="flex items-center gap-1">
                <ChevronRight className={`w-3.5 h-3.5 text-gray-300 dark:text-gray-600 ${isRTL ? 'rotate-180' : ''}`} />
                {index === breadcrumbs.length - 1 ? (
                  <span className="text-gray-600 dark:text-gray-300 font-medium">
                    {crumb.label}
                  </span>
                ) : (
                  <Link
                    to={crumb.path}
                    className="text-gray-400 dark:text-gray-500 hover:text-accent-500 dark:hover:text-accent-400 transition-colors duration-200"
                  >
                    {crumb.label}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}

      {/* Header content */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {Icon && (
            <div className="relative">
              {/* Subtle glow behind icon */}
              <div className="absolute inset-0 rounded-2xl bg-accent-500/20 blur-lg opacity-60 dark:opacity-40" />
              <div className="relative w-13 h-13 rounded-2xl bg-gradient-to-br from-accent-50 to-accent-100 dark:from-accent-900/40 dark:to-accent-800/30 flex items-center justify-center flex-shrink-0 shadow-sm border border-accent-200/40 dark:border-accent-700/30">
                <Icon className="w-6 h-6 text-accent-600 dark:text-accent-400" strokeWidth={1.8} />
              </div>
            </div>
          )}
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">
              {title}
            </h1>
            {description && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 leading-relaxed max-w-xl">
                {description}
              </p>
            )}
          </div>
        </div>

        {actions && (
          <div className={`flex items-center gap-3 flex-shrink-0 ${isRTL ? 'sm:mr-auto' : 'sm:ml-auto'}`}>
            {actions}
          </div>
        )}
      </div>
    </div>
  );
}
