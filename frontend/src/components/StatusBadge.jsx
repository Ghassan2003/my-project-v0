/**
 * StatusBadge - شارة حالة قابلة لإعادة الاستخدام.
 * يدعم: خريطة حالات مخصصة، الوضع الداكن، ألوان متعددة، مؤشر نقطي.
 */

import React, { memo } from 'react';
import { useI18n } from '../i18n/I18nContext';

const colorStyles = {
  green:  'bg-emerald-50 dark:bg-emerald-900/25 text-emerald-700 dark:text-emerald-400',
  red:    'bg-red-50 dark:bg-red-900/25 text-red-700 dark:text-red-400',
  yellow: 'bg-amber-50 dark:bg-amber-900/25 text-amber-700 dark:text-amber-400',
  blue:   'bg-riadah-50 dark:bg-riadah-900/25 text-riadah-700 dark:text-accent-400',
  gray:   'bg-gray-50 dark:bg-gray-700 text-gray-600 dark:text-gray-400',
  purple: 'bg-accent-50 dark:bg-accent-900/25 text-accent-700 dark:text-accent-400',
  orange: 'bg-accent-50 dark:bg-accent-900/25 text-accent-700 dark:text-accent-400',
};

const dotColorStyles = {
  green:  'bg-emerald-500 dark:bg-emerald-400',
  red:    'bg-red-500 dark:bg-red-400',
  yellow: 'bg-amber-500 dark:bg-amber-400',
  blue:   'bg-riadah-500 dark:bg-accent-400',
  gray:   'bg-gray-500 dark:bg-gray-400',
  purple: 'bg-accent-500 dark:bg-accent-400',
  orange: 'bg-accent-500 dark:bg-accent-400',
};

const defaultStatusMap = {
  active:     { label: 'نشط',         color: 'green' },
  inactive:   { label: 'غير نشط',     color: 'gray' },
  pending:    { label: 'معلق',        color: 'yellow' },
  approved:   { label: 'موافق عليه',   color: 'green' },
  rejected:   { label: 'مرفوض',       color: 'red' },
  completed:  { label: 'مكتمل',       color: 'blue' },
  cancelled:  { label: 'ملغي',        color: 'red' },
  processing: { label: 'قيد التنفيذ',  color: 'orange' },
  draft:      { label: 'مسودة',       color: 'gray' },
  shipped:    { label: 'مُرسل',       color: 'blue' },
  posted:     { label: 'مرحّل',       color: 'green' },
  on_hold:    { label: 'معلق',        color: 'yellow' },
  not_started:{ label: 'لم يبدأ',     color: 'gray' },
  in_progress:{ label: 'قيد التنفيذ',  color: 'blue' },
};

export default memo(function StatusBadge({ status, statusMap, dot = true }) {
  const { t } = useI18n();
  const map = statusMap || defaultStatusMap;
  const statusInfo = map[status];

  if (!statusInfo) {
    return (
      <span className={`
        inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium
        transition-all duration-200
        ${colorStyles.gray}
      `}>
        {dot && <span className={`w-1.5 h-1.5 rounded-full animate-status-dot ${dotColorStyles.gray}`} />}
        {status || '-'}
      </span>
    );
  }

  const colorClass = colorStyles[statusInfo.color] || colorStyles.gray;
  const dotClass = dotColorStyles[statusInfo.color] || dotColorStyles.gray;

  return (
    <span className={`
      inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium
      transition-all duration-200 ease-out
      ${colorClass}
    `}>
      {dot && <span className={`w-1.5 h-1.5 rounded-full animate-status-dot ${dotClass}`} />}
      {statusInfo.label}
    </span>
  );
});
