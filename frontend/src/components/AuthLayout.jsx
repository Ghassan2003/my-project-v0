/**
 * AuthLayout - Split-screen layout for authentication pages.
 * Left panel: decorative gradient with brand colors, floating shapes, logo, tagline, feature highlights.
 * Right panel: white/dark card with form content.
 * Supports RTL, dark mode, and language toggle.
 */

import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n/I18nContext';
import { Globe, Sun, Moon, BarChart3, Shield, Zap } from 'lucide-react';

const floatingShapes = [
  { size: 120, top: '8%', left: '8%', delay: '0s', duration: '12s', opacity: 0.08, color: '#FF6600', borderRadius: '50%' },
  { size: 80, top: '55%', left: '70%', delay: '2s', duration: '10s', opacity: 0.06, color: '#FFB84D', borderRadius: '50%' },
  { size: 150, top: '28%', left: '42%', delay: '4s', duration: '14s', opacity: 0.04, color: '#FFFFFF', borderRadius: '50%' },
  { size: 60, top: '72%', left: '18%', delay: '1s', duration: '8s', opacity: 0.1, color: '#FF6600', borderRadius: '50%' },
  { size: 100, top: '12%', left: '75%', delay: '3s', duration: '11s', opacity: 0.06, color: '#FFB84D', borderRadius: '30%' },
  { size: 40, top: '48%', left: '55%', delay: '5s', duration: '9s', opacity: 0.12, color: '#FFFFFF', borderRadius: '50%' },
  { size: 90, top: '82%', left: '58%', delay: '6s', duration: '13s', opacity: 0.05, color: '#FF6600', borderRadius: '50%' },
];

const features = [
  {
    icon: BarChart3,
    titleKey: 'authFeatureDash',
    descKey: 'authFeatureDashDesc',
  },
  {
    icon: Shield,
    titleKey: 'authFeatureSecure',
    descKey: 'authFeatureSecureDesc',
  },
  {
    icon: Zap,
    titleKey: 'authFeatureFast',
    descKey: 'authFeatureFastDesc',
  },
];

export default function AuthLayout({ children }) {
  const { isDark, toggleTheme } = useTheme();
  const { locale, toggleLocale, isRTL, t } = useI18n();

  return (
    <div className={`min-h-screen flex flex-col ${isRTL ? 'rtl' : 'ltr'}`}>
      {/* Main layout */}
      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Left decorative panel */}
        <div className="hidden lg:flex lg:w-[60%] relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #003366 0%, #004080 40%, #003366 70%, #002244 100%)' }}
        >
          {/* CSS Animations */}
          <style>{`
            @keyframes floatShape {
              0%, 100% { transform: translateY(0) rotate(0deg); }
              25% { transform: translateY(-30px) rotate(90deg); }
              50% { transform: translateY(-15px) rotate(180deg); }
              75% { transform: translateY(-40px) rotate(270deg); }
            }
            @keyframes pulseGlow {
              0%, 100% { box-shadow: 0 0 40px rgba(255,102,0,0.15), 0 0 80px rgba(255,102,0,0.08); }
              50% { box-shadow: 0 0 60px rgba(255,102,0,0.25), 0 0 120px rgba(255,102,0,0.12); }
            }
            @keyframes subtlePulse {
              0%, 100% { opacity: 0.6; }
              50% { opacity: 1; }
            }
            @keyframes slideUp {
              from { opacity: 0; transform: translateY(20px); }
              to { opacity: 1; transform: translateY(0); }
            }
          `}</style>

          {/* Dot pattern overlay */}
          <div
            className="absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage: `radial-gradient(circle, #ffffff 1px, transparent 1px)`,
              backgroundSize: '24px 24px',
            }}
          />

          {/* Geometric grid overlay */}
          <div
            className="absolute inset-0 opacity-[0.02]"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
            }}
          />

          {/* Accent gradient blob (top-right) */}
          <div
            className="absolute -top-32 -right-32 w-96 h-96 rounded-full opacity-20"
            style={{ background: 'radial-gradient(circle, rgba(255,102,0,0.3) 0%, transparent 70%)' }}
          />

          {/* Accent gradient blob (bottom-left) */}
          <div
            className="absolute -bottom-48 -left-48 w-[500px] h-[500px] rounded-full opacity-15"
            style={{ background: 'radial-gradient(circle, rgba(255,184,77,0.25) 0%, transparent 70%)' }}
          />

          {/* Floating geometric shapes */}
          {floatingShapes.map((shape, i) => (
            <div
              key={i}
              className="absolute"
              style={{
                width: shape.size,
                height: shape.size,
                top: shape.top,
                left: shape.left,
                opacity: shape.opacity,
                backgroundColor: shape.color,
                borderRadius: shape.borderRadius,
                animation: `floatShape ${shape.duration} ease-in-out ${shape.delay} infinite`,
              }}
            />
          ))}

          {/* Content overlay */}
          <div className="relative z-10 flex flex-col justify-center items-center p-12 text-center">
            {/* Logo with glowing orb */}
            <div className="mb-10">
              <div
                className="relative inline-flex items-center justify-center w-28 h-28 rounded-[2.25rem] bg-white/12 backdrop-blur-sm border border-white/20 shadow-[0_30px_80px_-40px_rgba(255,102,0,0.35)]"
                style={{ animation: 'pulseGlow 4s ease-in-out infinite' }}
              >
                {/* Glowing ring behind logo */}
                <div className="absolute inset-0 rounded-[2.25rem] border-2 border-[#FF6600]/30" />
                <div className="absolute -inset-2 rounded-[2.25rem] border border-[#FF6600]/10" />
                <img src="/logo.png" alt="ريادة ERP" className="w-20 h-20 object-contain relative z-10" />
              </div>
            </div>

            {/* Brand name */}
            <h1
              className="text-6xl font-black text-white tracking-tight mb-2"
              style={{ animation: 'slideUp 0.8s ease-out' }}
            >
              ريادة
              <span className="block text-2xl font-light tracking-[0.35em] mt-2" style={{ color: '#FFB84D' }}>
                ERP
              </span>
            </h1>
            <p className="text-lg mt-4 max-w-md leading-relaxed" style={{ color: 'rgba(255,255,255,0.6)' }}>
              {t('tagline')}
            </p>

            {/* Feature highlights */}
            <div className="mt-12 w-full max-w-sm space-y-5" style={{ animation: 'slideUp 1s ease-out 0.2s both' }}>
              {features.map((feat, i) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={i}
                    className="flex items-start gap-4 text-start group cursor-default"
                  >
                    <div className="shrink-0 w-10 h-10 rounded-xl bg-white/8 backdrop-blur-sm border border-white/10 flex items-center justify-center group-hover:bg-[#FF6600]/20 group-hover:border-[#FF6600]/30 transition-all duration-300">
                      <Icon className="w-5 h-5" style={{ color: '#FFB84D' }} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white/90">{t(feat.titleKey)}</p>
                      <p className="text-xs mt-0.5" style={{ color: 'rgba(255,255,255,0.4)' }}>{t(feat.descKey)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom bar */}
          <div className="absolute bottom-10 w-full px-12 flex items-center justify-between">
            <div className="flex items-center gap-3 text-sm" style={{ color: 'rgba(255,255,255,0.45)' }}>
              <div className="w-2 h-2 rounded-full bg-emerald-400" style={{ animation: 'subtlePulse 3s ease-in-out infinite' }} />
              {locale === 'ar' ? 'النظام متاح' : 'System Online'}
            </div>
            <div className="text-sm" style={{ color: 'rgba(255,255,255,0.25)' }}>
              v1.0.0
            </div>
          </div>
        </div>

        {/* Mobile banner (visible on small screens) */}
        <div
          className="lg:hidden relative overflow-hidden py-8 px-6"
          style={{ background: 'linear-gradient(135deg, #003366 0%, #004080 50%, #003366 100%)' }}
        >
          <style>{`
            @keyframes floatShape {
              0%, 100% { transform: translateY(0) rotate(0deg); }
              50% { transform: translateY(-15px) rotate(180deg); }
            }
          `}</style>
          {floatingShapes.slice(0, 3).map((shape, i) => (
            <div
              key={i}
              className="absolute rounded-full"
              style={{
                width: shape.size * 0.5,
                height: shape.size * 0.5,
                top: shape.top,
                left: shape.left,
                opacity: shape.opacity * 1.5,
                backgroundColor: shape.color,
                animation: `floatShape ${shape.duration} ease-in-out ${shape.delay} infinite`,
              }}
            />
          ))}

          <div className="relative z-10 flex items-center gap-4">
            <div className="relative">
              <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center shadow-lg shadow-[#FF6600]/20">
                <img src="/logo.png" alt="ريادة ERP" className="w-9 h-9 object-contain" />
              </div>
              <div className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-400 border-2" style={{ borderColor: '#FF7A18' }} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">
                ريادة <span style={{ color: '#FFB84D' }} className="font-light tracking-[0.2em]">ERP</span>
              </h1>
              <p className="text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>{t('loginSubtitle')}</p>
            </div>
          </div>
        </div>

        {/* Right panel - form area */}
        <div className="flex-1 lg:w-[40%] flex items-center justify-center p-6 sm:p-8 bg-gray-50 dark:bg-gray-900">
          {/* Controls row: language + theme toggle */}
          <div className="absolute top-4 right-4 flex items-center gap-2 z-20">
            {/* Language toggle */}
            <button
              onClick={toggleLocale}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-sm shadow-sm"
              aria-label="Toggle language"
            >
              <Globe className="w-4 h-4" />
              {locale === 'ar' ? 'EN' : 'عربي'}
            </button>

            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              className="p-1.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors shadow-sm"
              aria-label="Toggle theme"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>

          {/* Form content */}
          <div className="w-full max-w-md">
            {children}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className={`py-4 text-center text-xs border-t bg-white dark:bg-gray-800 text-gray-400 dark:text-gray-500 border-gray-200 dark:border-gray-700 ${isRTL ? 'rtl' : 'ltr'}`}>
        <div className="flex items-center justify-center gap-4">
          <span>{t('loginFooter')}</span>
          <span className="text-gray-300 dark:text-gray-600">|</span>
          <span>v1.0.0</span>
          <span className="text-gray-300 dark:text-gray-600">|</span>
          <a href="#" className="hover:text-[#FF6600] transition-colors">
            {locale === 'ar' ? 'مساعدة' : 'Help'}
          </a>
        </div>
      </footer>
    </div>
  );
}
