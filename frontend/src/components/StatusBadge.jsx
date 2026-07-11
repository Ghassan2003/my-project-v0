/**
 * StatusBadge - Reusable status badge component.
 * Supports: custom status map, dark mode, multiple colors, dot indicator.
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
  active:      { labelKey: 'status_active',      color: 'green' },
  inactive:    { labelKey: 'status_inactive',    color: 'gray' },
  pending:     { labelKey: 'status_pending',     color: 'yellow' },
  approved:    { labelKey: 'status_approved',    color: 'green' },
  rejected:    { labelKey: 'status_rejected',    color: 'red' },
  completed:   { labelKey: 'status_completed',   color: 'blue' },
  cancelled:   { labelKey: 'status_cancelled',   color: 'red' },
  processing:  { labelKey: 'status_processing',  color: 'orange' },
  draft:       { labelKey: 'status_draft',       color: 'gray' },
  shipped:     { labelKey: 'status_shipped',     color: 'blue' },
  posted:      { labelKey: 'status_posted',      color: 'green' },
  on_hold:     { labelKey: 'status_on_hold',     color: 'yellow' },
  not_started: { labelKey: 'status_not_started', color: 'gray' },
  in_progress: { labelKey: 'status_in_progress', color: 'blue' },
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
  const label = typeof statusInfo.labelKey === 'string' ? t(statusInfo.labelKey) : (statusInfo.label || status);

  return (
    <span className={`
      inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium
      transition-all duration-200 ease-out
      ${colorClass}
    `}>
      {dot && <span className={`w-1.5 h-1.5 rounded-full animate-status-dot ${dotClass}`} />}
      {label}
    </span>
  );
});