/**
 * Modal - مكون نافذة منبثقة قابلة لإعادة الاستخدام.
 * يدعم: الأحجام، الوضع الداكن، RTL، الإغلاق بالنقر خارجاً، مفتاح ESC، الرسم البواب.
 */

import { useEffect, useCallback, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

const sizeClasses = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  '2xl': 'max-w-5xl',
  '3xl': 'max-w-7xl',
};

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  footer,
  showClose = true,
}) {
  const { isRTL, t } = useI18n();
  const [isVisible, setIsVisible] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);

  // Handle open/close animation states
  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
      // Trigger enter animation on next frame
      requestAnimationFrame(() => {
        setIsAnimating(true);
      });
    } else if (isVisible) {
      setIsAnimating(false);
      // Wait for exit animation before removing from DOM
      const timer = setTimeout(() => {
        setIsVisible(false);
      }, 250); // Match animation duration
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  // Close on ESC key
  const handleKeyDown = useCallback((e) => {
    if (e.key === 'Escape') {
      onClose?.();
    }
  }, [onClose]);

  // Bind ESC listener and prevent body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, handleKeyDown]);

  if (!isVisible) return null;

  const modalContent = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {/* Glass morphism backdrop with stronger blur */}
      <div
        className={`absolute inset-0 bg-black/40 dark:bg-black/60 backdrop-blur-md transition-opacity duration-300 ${isAnimating ? 'opacity-100' : 'opacity-0'}`}
        onClick={onClose}
        style={{ transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)' }}
      />

      {/* Modal panel */}
      <div
        className={`
          relative w-full ${sizeClasses[size] || sizeClasses.md}
          bg-white dark:bg-gray-800
          rounded-2xl shadow-2xl shadow-black/10 dark:shadow-black/30
          border border-gray-200/80 dark:border-gray-700/60
          max-h-[90vh] flex flex-col
          transition-all duration-300
          ${isAnimating
            ? 'opacity-100 translate-y-0 scale-100'
            : 'opacity-0 translate-y-6 scale-[0.97]'
          }
        `}
        style={{ transitionTimingFunction: 'cubic-bezier(0.16, 1, 0.3, 1)' }}
      >
        {/* Colored top accent border */}
        <div className="absolute top-0 left-0 right-0 h-[3px] rounded-t-2xl bg-gradient-to-r from-accent-500 via-accent-400 to-accent-600" />

        {/* Header */}
        {(title || showClose) && (
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 dark:border-gray-700/50">
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 truncate">
              {title}
            </h2>
            {showClose && (
              <button
                onClick={onClose}
                className={`
                  w-8 h-8 rounded-full flex items-center justify-center
                  text-gray-400 hover:text-gray-600
                  dark:text-gray-500 dark:hover:text-gray-300
                  hover:bg-gray-100 dark:hover:bg-gray-700
                  hover:scale-110
                  transition-all duration-200
                  ${!title ? 'ml-auto' : ''}
                `}
                aria-label={t('close')}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="px-6 py-4 border-t border-gray-100 dark:border-gray-700/50 bg-gradient-to-r from-gray-50/80 to-gray-50/40 dark:from-gray-800/80 dark:to-gray-800/40 rounded-b-2xl">
            <div className={`flex items-center gap-3 ${isRTL ? 'justify-start' : 'justify-end'}`}>
              {footer}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
