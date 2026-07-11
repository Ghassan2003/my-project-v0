import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import { Home, Search } from 'lucide-react';

export default function NotFoundPage() {
  const { t } = useI18n();

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-4">
      <div className="text-center">
        <div className="text-8xl font-extrabold text-gray-200 dark:text-gray-700 mb-4">404</div>
        <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-200 mb-2">
          {t('pageNotFound') || 'الصفحة غير موجودة'}
        </h1>
        <p className="text-gray-500 dark:text-gray-400 mb-8 max-w-md mx-auto">
          {t('pageNotFoundDesc') || 'عذراً، الصفحة التي تبحث عنها غير موجودة أو تم نقلها.'}
        </p>
        <div className="flex items-center justify-center gap-3">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-riadah-500 hover:bg-riadah-600 text-white rounded-xl font-medium transition-colors"
          >
            <Home className="w-4 h-4" />
            {t('dashboard') || 'الرئيسية'}
          </Link>
        </div>
      </div>
    </div>
  );
}