/**
 * ConfirmDialog - حوار تأكيد قابلة لإعادة الاستخدام.
 * يدعم: الأنواع (خطر/تحذير/معلومات)، حالة التحميل، الوضع الداكن.
 */

import { AlertTriangle, Info, Loader2, ShieldAlert, AlertCircle } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import Modal from './Modal';

const typeStyles = {
  danger: {
    icon: ShieldAlert,
    iconBg: 'bg-gradient-to-br from-red-100 to-red-50 dark:from-red-950/40 dark:to-red-900/20',
    iconColor: 'text-red-600 dark:text-red-400',
    iconRing: 'ring-1 ring-red-200/50 dark:ring-red-800/50',
    btnBg: 'bg-gradient-to-r from-red-600 to-red-500 hover:from-red-700 hover:to-red-600 focus:ring-red-500',
    borderColor: 'border-red-200 dark:border-red-800/50',
  },
  warning: {
    icon: AlertTriangle,
    iconBg: 'bg-gradient-to-br from-amber-100 to-amber-50 dark:from-amber-950/40 dark:to-amber-900/20',
    iconColor: 'text-amber-600 dark:text-amber-400',
    iconRing: 'ring-1 ring-amber-200/50 dark:ring-amber-800/50',
    btnBg: 'bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-700 hover:to-amber-600 focus:ring-amber-500',
    borderColor: 'border-amber-200 dark:border-amber-800/50',
  },
  info: {
    icon: AlertCircle,
    iconBg: 'bg-gradient-to-br from-accent-100 to-accent-50 dark:from-accent-950/40 dark:to-accent-900/20',
    iconColor: 'text-accent-500 dark:text-accent-400',
    iconRing: 'ring-1 ring-accent-200/50 dark:ring-accent-800/50',
    btnBg: 'bg-gradient-to-r from-accent-500 to-accent-600 hover:from-accent-600 hover:to-accent-700 focus:ring-accent-500',
    borderColor: 'border-accent-200 dark:border-accent-800/50',
  },
};

export default function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText,
  cancelText,
  type = 'danger',
  loading = false,
}) {
  const { t } = useI18n();
  const styles = typeStyles[type] || typeStyles.danger;
  const TypeIcon = styles.icon;

  const resolvedTitle = title || t('confirmAction');
  const resolvedMessage = message || t('thisActionCannot');
  const resolvedConfirmText = confirmText || t('deleteBtn');
  const resolvedCancelText = cancelText || t('cancelBtn');

  return (
    <Modal
      isOpen={isOpen}
      onClose={loading ? undefined : onClose}
      title={resolvedTitle}
      size="sm"
      footer={
        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={onClose}
            disabled={loading}
            className="
              flex-1 px-4 py-2.5 rounded-xl text-sm font-medium
              text-gray-700 dark:text-gray-300
              bg-gray-100 dark:bg-gray-700/50
              hover:bg-gray-200 dark:hover:bg-gray-600/50
              border border-gray-200 dark:border-gray-600/50
              transition-all duration-200 disabled:opacity-50
              active:scale-[0.98]
            "
          >
            {resolvedCancelText}
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={`
              flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold text-white
              focus:outline-none focus:ring-2 focus:ring-offset-2
              dark:focus:ring-offset-gray-800
              transition-all duration-200 disabled:opacity-70
              active:scale-[0.98]
              shadow-sm
              ${styles.btnBg}
            `}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                {t('loading')}
              </span>
            ) : (
              resolvedConfirmText
            )}
          </button>
        </div>
      }
    >
      <div className="flex flex-col items-center text-center py-4">
        {/* Icon with gradient background and ring */}
        <div className={`relative mb-5`}>
          <div className={`w-16 h-16 rounded-2xl ${styles.iconBg} ${styles.iconRing} flex items-center justify-center`}>
            <TypeIcon className={`w-8 h-8 ${styles.iconColor}`} strokeWidth={1.5} />
          </div>
          {/* Subtle glow behind icon */}
          <div className="absolute inset-0 rounded-2xl blur-xl opacity-20 bg-current" style={{ color: 'var(--current-color)' }} />
        </div>
        {/* Message */}
        <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed max-w-xs">
          {resolvedMessage}
        </p>
      </div>
    </Modal>
  );
}
