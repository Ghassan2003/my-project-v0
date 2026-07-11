/**
 * Forgot Password page - Step 1: Enter email to receive verification code.
 * Sends a 6-digit OTP to the user's email for password recovery.
 * Features: split-screen layout, animated envelope, dev code, countdown, i18n, RTL, dark mode.
 */

import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { forgotPasswordAPI } from '../api';
import { Mail, Loader2, ArrowRight, KeyRound, CheckCircle, MailOpen } from 'lucide-react';
import toast from 'react-hot-toast';
import { useI18n } from '../i18n/I18nContext';
import AuthLayout from '../components/AuthLayout';

export default function ForgotPasswordPage() {
  const { t, locale, isRTL, isDark } = useI18n();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [devCode, setDevCode] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error(t('emailRequired'));
      return;
    }

    setLoading(true);
    try {
      const response = await forgotPasswordAPI.request(email);
      setSent(true);
      if (import.meta.env.DEV && response.data._dev_code) setDevCode(response.data._dev_code);
      toast.success(t('forgotPasswordSent'));
    } catch (error) {
      const msg = error.response?.data?.email?.[0] || error.response?.data?.error || t('error');
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // ===== Success State =====
  if (sent) {
    return (
      <AuthLayout>
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          <div className="h-1.5" style={{ background: 'linear-gradient(90deg, #FF7A18, #FFB84D)' }} />
          <div className="p-8 sm:p-10 text-center">
            {/* Animated success icon */}
            <style>{`
              @keyframes successBounce {
                0% { transform: scale(0.5); opacity: 0; }
                50% { transform: scale(1.1); }
                100% { transform: scale(1); opacity: 1; }
              }
              @keyframes successRing {
                0% { transform: scale(1); opacity: 0.6; }
                100% { transform: scale(1.6); opacity: 0; }
              }
            `}</style>
            <div className="relative inline-block mb-6">
              <div className="absolute inset-0 rounded-full border-2 border-emerald-400" style={{ animation: 'successRing 2s ease-out infinite' }} />
              <div className="relative inline-flex items-center justify-center w-20 h-20 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-500 dark:text-emerald-400" style={{ animation: 'successBounce 0.6s ease-out' }}>
                <MailOpen className="w-10 h-10" />
              </div>
              <div className="absolute -top-1 -end-1 inline-flex items-center justify-center w-7 h-7 rounded-full bg-emerald-500 text-white shadow-lg" style={{ animation: 'successBounce 0.6s ease-out 0.2s both' }}>
                <CheckCircle className="w-4 h-4" />
              </div>
            </div>

            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">
              {t('forgotPasswordCheckEmail')}
            </h2>
            <p className="text-gray-500 dark:text-gray-400 mb-2 text-sm">
              {t('codeSentTo')}
            </p>
            <p className="font-semibold mb-6 text-lg" style={{ color: '#FF7A18' }} dir="ltr">{email}</p>

            {/* Dev code - development only */}
            {import.meta.env.DEV && devCode && (
              <div className="mb-6 p-4 rounded-xl border" style={{
                background: isDark ? 'rgba(120,53,15,0.15)' : 'rgba(255,251,235,0.8)',
                borderColor: isDark ? 'rgba(146,64,14,0.3)' : 'rgba(251,191,36,0.3)',
              }}>
                <p className="text-sm font-medium text-amber-700 dark:text-amber-400 mb-1">{t('verificationCodeDev')}</p>
                <p className="text-3xl font-bold tracking-widest font-mono text-amber-800 dark:text-amber-300" dir="ltr">{devCode}</p>
              </div>
            )}

            <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">{t('codeValid15Min')}</p>

            <div className="space-y-3">
              <button
                onClick={() => navigate('/reset-password', { state: { email, ...(import.meta.env.DEV && devCode ? { devCode } : {}) } })}
                className="w-full text-white font-semibold py-3.5 rounded-xl shadow-lg transition-all duration-300 flex items-center justify-center gap-2"
                style={{
                  background: 'linear-gradient(135deg, #FF7A18, #FFB84D)',
                  boxShadow: '0 4px 20px rgba(255,102,0,0.25)',
                }}
              >
                {t('forgotPasswordEnterCode')}
                <ArrowRight className={`w-4 h-4 ${isRTL ? '' : 'rotate-180'}`} />
              </button>
              <Link
                to="/login"
                className="block w-full text-center text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 font-medium py-2 text-sm transition-colors"
              >
                {t('backToLogin')}
              </Link>
            </div>
          </div>
        </div>
      </AuthLayout>
    );
  }

  // ===== Form State =====
  return (
    <AuthLayout>
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        {/* Gradient top border */}
        <div className="h-1.5" style={{ background: 'linear-gradient(90deg, #FF7A18, #FFB84D)' }} />
        <div className="p-8 sm:p-10">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl text-white mb-4 shadow-lg" style={{ background: 'linear-gradient(135deg, #FF7A18, #FFB84D)', boxShadow: '0 8px 24px rgba(255,122,24,0.22)' }}>
              <KeyRound className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('forgotPasswordTitle')}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">{t('forgotPasswordDescShort')}</p>
          </div>

          {/* Animated envelope illustration */}
          <style>{`
            @keyframes envelopeFloat {
              0%, 100% { transform: translateY(0); }
              50% { transform: translateY(-8px); }
            }
            @keyframes arrowBounce {
              0%, 100% { transform: translateX(0); }
              50% { transform: translateX(4px); }
            }
          `}</style>
          <div className="flex justify-center mb-8">
            <div className="relative" style={{ animation: 'envelopeFloat 3s ease-in-out infinite' }}>
              <div className="w-24 h-16 rounded-xl border-2 flex items-center justify-center" style={{
                background: isDark ? 'rgba(255,122,24,0.12)' : 'rgba(255,184,77,0.12)',
                borderColor: isDark ? 'rgba(255,122,24,0.25)' : 'rgba(255,184,77,0.3)',
              }}>
                <Mail className="w-8 h-8" style={{ color: '#FF7A18' }} />
              </div>
              <div className="absolute -bottom-2 -end-2 w-8 h-8 rounded-full flex items-center justify-center shadow-lg" style={{
                background: 'linear-gradient(135deg, #FF7A18, #FFB84D)',
                boxShadow: '0 4px 12px rgba(255,122,24,0.3)',
                animation: 'arrowBounce 2s ease-in-out infinite',
              }}>
                <ArrowRight className="w-4 h-4 text-white" />
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{t('email')}</label>
              <div className="relative">
                <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none">
                  <Mail className="w-4.5 h-4.5 text-gray-400" />
                </div>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('enterEmailAddress')}
                  className="w-full pe-4 ps-11 py-3.5 bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-xl text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 outline-none transition-all duration-200"
                  onFocus={(e) => { e.target.style.borderColor = '#FF6600'; e.target.style.boxShadow = '0 0 0 3px rgba(255,102,0,0.1)'; }}
                  onBlur={(e) => { e.target.style.borderColor = ''; e.target.style.boxShadow = 'none'; }}
                  dir="ltr"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full text-white font-semibold py-3.5 rounded-xl shadow-lg transition-all duration-300 disabled:opacity-50 disabled:shadow-none flex items-center justify-center gap-2 disabled:cursor-not-allowed"
              style={{
                background: loading
                  ? 'linear-gradient(135deg, #6b7280, #9ca3af)'
                  : 'linear-gradient(135deg, #FF7A18, #FFB84D)',
                boxShadow: loading ? 'none' : '0 4px 20px rgba(255,122,24,0.25)',
              }}
            >
              {loading ? (
                <><Loader2 className="w-5 h-5 animate-spin" /> {t('loading')}</>
              ) : (
                <>{t('forgotPasswordSend')} <ArrowRight className={`w-4 h-4 ${isRTL ? '' : 'rotate-180'}`} /></>
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link
              to="/login"
              className="text-sm font-medium transition-colors hover:underline"
              style={{ color: '#FF6600' }}
            >
              {t('backToLogin')}
            </Link>
          </div>
        </div>
      </div>
    </AuthLayout>
  );
}
