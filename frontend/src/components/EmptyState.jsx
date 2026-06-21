/**
 * EmptyState - عرض حالة فارغة قابلة لإعادة الاستخدام.
 * يدعم: الأيقونة، الوضع الداكن، زر الإجراء، تصاميم متعددة.
 */

import React, { memo } from 'react';
import { useI18n } from '../i18n/I18nContext';

const illustrationVariants = {
  default: (
    <svg className="w-full h-full" viewBox="0 0 200 160" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Document illustration */}
      <rect x="50" y="20" width="100" height="120" rx="12" className="fill-gray-200 dark:fill-gray-700" />
      <rect x="65" y="45" width="60" height="6" rx="3" className="fill-gray-300 dark:fill-gray-600" />
      <rect x="65" y="60" width="45" height="6" rx="3" className="fill-gray-300 dark:fill-gray-600" />
      <rect x="65" y="75" width="55" height="6" rx="3" className="fill-gray-300 dark:fill-gray-600" />
      <rect x="65" y="90" width="35" height="6" rx="3" className="fill-gray-300 dark:fill-gray-600" />
      {/* Search icon */}
      <circle cx="150" cy="110" r="20" className="stroke-accent-400 dark:stroke-accent-500" strokeWidth="3" />
      <line x1="164" y1="124" x2="176" y2="136" className="stroke-accent-400 dark:stroke-accent-500" strokeWidth="3" strokeLinecap="round" />
    </svg>
  ),
};

export default memo(function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  variant = 'default',
  size = 'md',
}) {
  const { t } = useI18n();

  const displayTitle = title || t('emptyTitle');
  const displayDescription = description || t('emptyDescription');

  const sizeClasses = {
    sm: {
      container: 'py-10 px-4',
      illustration: 'w-20 h-16',
      iconWrapper: 'w-14 h-14',
      iconSize: 'w-7 h-7',
      title: 'text-base',
      desc: 'text-xs',
    },
    md: {
      container: 'py-16 px-4',
      illustration: 'w-28 h-22',
      iconWrapper: 'w-20 h-20',
      iconSize: 'w-10 h-10',
      title: 'text-lg',
      desc: 'text-sm',
    },
    lg: {
      container: 'py-24 px-4',
      illustration: 'w-36 h-28',
      iconWrapper: 'w-24 h-24',
      iconSize: 'w-12 h-12',
      title: 'text-xl',
      desc: 'text-base',
    },
  };

  const s = sizeClasses[size] || sizeClasses.md;

  return (
    <div className={`flex flex-col items-center justify-center ${s.container} animate-fade-in-up`}>
      {Icon ? (
        <div className={`relative group`}>
          {/* Glow ring behind icon */}
          <div className="absolute inset-0 rounded-full bg-gradient-to-br from-accent-400/20 to-riadah-500/20 blur-xl opacity-60 group-hover:opacity-100 transition-opacity duration-500" />
          <div className={`relative ${s.iconWrapper} rounded-3xl bg-gradient-to-br from-accent-50 to-accent-100 dark:from-accent-900/30 dark:to-accent-800/25 flex items-center justify-center mb-6 border border-accent-200/60 dark:border-accent-700/40 shadow-glow-sm`}>
            <Icon className={`${s.iconSize} text-accent-600 dark:text-accent-300`} strokeWidth={1.5} />
          </div>
        </div>
      ) : (
        <div className="mb-6 animate-float">
          <div className={`${s.illustration} opacity-95`}> 
            {illustrationVariants[variant]}
          </div>
        </div>
      )}
      <h3 className={`${s.title} font-semibold text-gray-700 dark:text-gray-100 mb-2`}>
        {displayTitle}
      </h3>
      <p className={`${s.desc} text-gray-400 dark:text-gray-500 text-center max-w-sm mb-8 leading-relaxed`}>
        {displayDescription}
      </p>
      {action && (
        <div className="animate-fade-in" style={{ animationDelay: '0.2s', animationFillMode: 'both' }}>
          {action}
        </div>
      )}
    </div>
  );
});
