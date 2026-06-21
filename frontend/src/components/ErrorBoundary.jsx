/**
 * ErrorBoundary - حد أخطاء React مع صفحة خطأ صديقة للمستخدم.
 * يدعم: الوضع الداكن، إعادة المحاولة، التسجيل في وحدة التحكم.
 */

import { Component } from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

// Inner component that can use hooks
function ErrorFallback({ error, onRetry }) {
  const { t } = useI18n();

  return (
    <div className="min-h-[400px] flex items-center justify-center p-6 bg-gradient-to-br from-accent-50 via-white to-white dark:from-accent-900/20 dark:via-slate-950 dark:to-slate-950">
      <div className="text-center max-w-md animate-fade-in bg-white/80 dark:bg-slate-950/90 border border-accent-100/70 dark:border-accent-700/40 rounded-[32px] shadow-glow-lg backdrop-blur-xl p-8">
        {/* Icon */}
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-accent-100 to-accent-200 dark:from-accent-900/40 dark:to-accent-800/30 flex items-center justify-center mx-auto mb-6 shadow-glow-accent">
          <AlertTriangle className="w-10 h-10 text-accent-700 dark:text-accent-300" />
        </div>

        {/* Title */}
        <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-3">
          {t('somethingWentWrong')}
        </h2>

        {/* Description */}
        <p className="text-sm text-gray-600 dark:text-gray-300 mb-8 leading-relaxed">
          {t('errorDescription')}
        </p>

        {/* Error details (development) */}
        {error && process.env.NODE_ENV === 'development' && (
          <pre className="text-xs text-left bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3 mb-6 text-red-600 dark:text-red-400 overflow-auto max-h-32">
            {error.toString()}
          </pre>
        )}

        {/* Actions */}
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <button
            onClick={onRetry}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent-600 hover:bg-accent-700 text-white text-sm font-medium transition-colors shadow-glow-accent"
          >
            <RefreshCw className="w-4 h-4" />
            {t('tryAgain')}
          </button>
          <button
            onClick={() => (window.location.href = '/dashboard')}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl border border-accent-200/70 bg-white text-accent-700 hover:bg-accent-50 dark:bg-slate-900 dark:border-accent-700/50 dark:text-accent-300 dark:hover:bg-accent-900/30 text-sm font-medium transition-colors"
          >
            <Home className="w-4 h-4" />
            {t('goHome')}
          </button>
        </div>
      </div>
    </div>
  );
}

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary]', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <ErrorFallback
          error={this.state.error}
          onRetry={this.handleRetry}
        />
      );
    }

    return this.props.children;
  }
}
