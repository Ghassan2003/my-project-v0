/**
 * Loading spinner component with skeleton and dark mode support.
 * Premium animated spinners with brand colors.
 */

import { useI18n } from '../i18n/I18nContext';

export default function LoadingSpinner({ message, type = 'spinner' }) {
  const { t } = useI18n();
  const displayMessage = message || t('loadspin_loading');

  if (type === 'skeleton') {
    return <SkeletonLoader />;
  }

  if (type === 'dots') {
    return <DotsLoader message={displayMessage} />;
  }

  if (type === 'pulse') {
    return <PulseLoader message={displayMessage} />;
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-gray-900 transition-colors duration-300">
      <div className="text-center animate-fade-in">
        {/* Premium dual-ring spinner */}
        <div className="relative mx-auto mb-8 w-16 h-16">
          {/* Outer ring */}
          <div className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-accent-600 animate-spin" />
          {/* Middle ring (reverse) */}
          <div className="absolute inset-2 rounded-full border-[2px] border-transparent border-b-accent-400 dark:border-b-accent-300" style={{ animation: 'spin 1.5s linear infinite reverse' }} />
          {/* Inner glow dot */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-3 h-3 rounded-full bg-accent-500 animate-pulse-soft" style={{ boxShadow: '0 0 12px rgba(255, 102, 0, 0.5)' }} />
          </div>
          {/* Subtle glow */}
          <div className="absolute inset-0 rounded-full animate-glow opacity-40" />
        </div>
        <p className="text-gray-500 dark:text-gray-400 text-base font-medium font-arabic tracking-wide">
          {displayMessage}
        </p>
      </div>
    </div>
  );
}

/** Animated dots loader */
function DotsLoader({ message }) {
  return (
    <div className="flex items-center justify-center min-h-[200px] bg-gray-50 dark:bg-gray-900 transition-colors duration-300">
      <div className="text-center animate-fade-in">
        <div className="flex items-center justify-center gap-2 mb-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="w-3 h-3 rounded-full bg-accent-500"
              style={{
                animation: 'dotBounce 1.4s ease-in-out infinite',
                animationDelay: `${i * 0.16}s`,
                boxShadow: '0 0 8px rgba(255, 102, 0, 0.3)',
              }}
            />
          ))}
        </div>
        <p className="text-gray-500 dark:text-gray-400 text-sm font-medium font-arabic">
          {message}
        </p>
        <style>{`
          @keyframes dotBounce {
            0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
            40% { transform: scale(1); opacity: 1; }
          }
        `}</style>
      </div>
    </div>
  );
}

/** Pulse ring loader */
function PulseLoader({ message }) {
  return (
    <div className="flex items-center justify-center min-h-[200px] bg-gray-50 dark:bg-gray-900 transition-colors duration-300">
      <div className="text-center animate-fade-in">
        <div className="relative mx-auto mb-4 w-12 h-12">
          <div className="absolute inset-0 rounded-full bg-accent-500/30 animate-ping-slow" />
          <div className="absolute inset-2 rounded-full bg-accent-500/40 animate-ping-slow" style={{ animationDelay: '0.5s' }} />
          <div className="absolute inset-4 rounded-full bg-accent-500 flex items-center justify-center" style={{ boxShadow: '0 0 15px rgba(255, 102, 0, 0.4)' }} />
        </div>
        <p className="text-gray-500 dark:text-gray-400 text-sm font-medium font-arabic">
          {message}
        </p>
      </div>
    </div>
  );
}

/** Skeleton loading cards (premium) */
export function SkeletonLoader() {
  return (
    <div className="p-6 space-y-6 animate-fade-in">
      {/* Header skeleton */}
      <div className="flex items-center justify-between">
        <div className="skeleton skeleton-heading h-8 w-48 rounded-lg"></div>
        <div className="flex gap-3">
          <div className="skeleton skeleton-button h-10 w-28 rounded-xl"></div>
          <div className="skeleton skeleton-button h-10 w-28 rounded-xl"></div>
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="bg-white dark:bg-gray-800 rounded-2xl p-5 border border-gray-100 dark:border-gray-700/50 card-hover">
            <div className="flex items-center gap-3">
              <div className="skeleton w-10 h-10 rounded-xl"></div>
              <div className="flex-1 space-y-2">
                <div className="skeleton skeleton-text h-3 w-24 rounded-md"></div>
                <div className="skeleton h-7 w-16 rounded-md"></div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Table skeleton */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700/50 overflow-hidden">
        <div className="p-4 border-b border-gray-100 dark:border-gray-700/50">
          <div className="skeleton h-10 w-full max-w-md rounded-xl"></div>
        </div>
        <div className="p-4 space-y-4">
          {[1, 2, 3, 4, 5].map(i => (
            <div key={i} className="flex items-center gap-4">
              <div className="skeleton w-5 h-5 rounded-md"></div>
              <div className="skeleton skeleton-text h-4 flex-1 rounded-md"></div>
              <div className="skeleton skeleton-text h-4 w-24 rounded-md"></div>
              <div className="skeleton skeleton-text h-4 w-20 rounded-md"></div>
              <div className="skeleton h-8 w-20 rounded-lg"></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Inline loading spinner */
export function InlineSpinner({ size = 'md' }) {
  const sizeMap = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-7 h-7',
  };
  return (
    <svg
      className={`${sizeMap[size]} animate-spin text-accent-500`}
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

/** Page-level loading overlay */
export function PageLoader() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/80 dark:bg-gray-900/80 backdrop-blur-sm">
      <div className="text-center">
        <div className="relative mx-auto mb-4 w-12 h-12">
          <div className="absolute inset-0 rounded-full border-[3px] border-gray-200 dark:border-gray-700" />
          <div className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-accent-500 animate-spin" />
        </div>
      </div>
    </div>
  );
}
