/**
 * Reset Password page - Step 2: Enter verification code + new password.
 * Verifies the 6-digit OTP and sets the new password.
 * Features: split-screen layout, OTP grid, password strength, resend countdown,
 * i18n, RTL, dark mode.
 */

import { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { forgotPasswordAPI } from '../api';
import { Lock, Eye, EyeOff, Loader2, CheckCircle, ArrowRight, ArrowLeft, RotateCcw } from 'lucide-react';
import toast from 'react-hot-toast';
import { useI18n } from '../i18n/I18nContext';
import AuthLayout from '../components/AuthLayout';

function getPasswordStrength(password) {
  if (!password) return { level: 0, label: '', color: '', gradient: '' };
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  if (score <= 2) return { level: 1, label: 'passwordStrengthWeak', color: '#ef4444', gradient: 'linear-gradient(90deg, #ef4444, #f87171)' };
  if (score <= 3) return { level: 2, label: 'passwordStrengthMedium', color: '#f59e0b', gradient: 'linear-gradient(90deg, #f59e0b, #fbbf24)' };
  return { level: 3, label: 'passwordStrengthStrong', color: '#10b981', gradient: 'linear-gradient(90deg, #FF7A18, #10b981)' };
}

export default function ResetPasswordPage() {
  const { t, locale, isRTL, isDark } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const timerRef = useRef(null);

  const strength = getPasswordStrength(newPassword);

  // Get email from navigation state
  useEffect(() => {
    const stateEmail = location.state?.email;
    if (stateEmail) {
      setEmail(stateEmail);
    } else {
      navigate('/forgot-password');
    }
  }, [location.state, navigate]);

  // Resend countdown timer
  useEffect(() => {
    if (resendTimer > 0) {
      timerRef.current = setTimeout(() => setResendTimer(resendTimer - 1), 1000);
    }
    return () => clearTimeout(timerRef.current);
  }, [resendTimer]);

  const handleResendCode = async () => {
    if (resendTimer > 0 || !email) return;
    try {
      await forgotPasswordAPI.request(email);
      toast.success(t('forgotPasswordSent'));
      setResendTimer(60);
    } catch {
      toast.error(t('error'));
    }
  };

  const handleCodeInput = (index, value) => {
    if (value.length > 1) value = value.slice(-1);
    if (!/^\d*$/.test(value)) return;
    const newCode = [...code];
    newCode[index] = value;
    setCode(newCode);
    if (value && index < 5) {
      document.getElementById(`reset-code-${index + 1}`)?.focus();
    }
  };

  const handleCodeKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      document.getElementById(`reset-code-${index - 1}`)?.focus();
    }
    if (e.key === 'Enter' && code.join('').length === 6 && newPassword.length >= 8) {
      document.getElementById('reset-form')?.requestSubmit();
    }
  };

  const handlePasteCode = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    const newCode = [...code];
    for (let i = 0; i < pasted.length; i++) newCode[i] = pasted[i];
    setCode(newCode);
    if (pasted.length >= 6) document.getElementById('reset-code-5')?.focus();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fullCode = code.join('');

    if (fullCode.length !== 6) {
      toast.error(t('enterVerificationCode'));
      return;
    }
    if (newPassword.length < 8) {
      toast.error(t('passwordMin8'));
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error(t('passwordMismatch'));
      return;
    }

    setLoading(true);
    try {
      await forgotPasswordAPI.reset({
        email,
        code: fullCode,
        new_password: newPassword,
        new_password_confirm: confirmPassword,
      });
      setResetDone(true);
      toast.success(t('resetPasswordSuccess'));
    } catch (error) {
      const msg = error.response?.data?.error || error.response?.data?.code?.[0] ||
        error.response?.data?.new_password?.[0] || error.response?.data?.new_password_confirm?.[0] || t('error');
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  // ===== Success Screen =====
  if (resetDone) {
    return (
      <AuthLayout>
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          <div className="h-1.5" style={{ background: 'linear-gradient(90deg, #FF7A18, #FFB84D)' }} />
          <div className="p-8 sm:p-10 text-center">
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
                <CheckCircle className="w-10 h-10" />
              </div>
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-3">{t('resetPasswordSuccess')}</h2>
            <p className="text-gray-500 dark:text-gray-400 mb-6 text-sm">{t('resetPasswordSuccessDesc')}</p>
            <button
              onClick={() => navigate('/login')}
              className="w-full text-white font-semibold py-3.5 rounded-xl shadow-lg transition-all duration-300 flex items-center justify-center gap-2"
              style={{
                background: 'linear-gradient(135deg, #FF7A18, #FFB84D)',
                boxShadow: '0 4px 20px rgba(255,122,24,0.25)',
              }}
            >
              {t('backToLogin')}
              <ArrowRight className={`w-4 h-4 ${isRTL ? '' : 'rotate-180'}`} />
            </button>
          </div>
        </div>
      </AuthLayout>
    );
  }

  // ===== Form Screen =====
  return (
    <AuthLayout>
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        {/* Gradient top border */}
        <div className="h-1.5" style={{ background: 'linear-gradient(90deg, #FF7A18, #FFB84D)' }} />
        <div className="p-8 sm:p-10">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl text-white mb-4 shadow-lg" style={{ background: 'linear-gradient(135deg, #FF7A18, #FFB84D)', boxShadow: '0 8px 24px rgba(255,122,24,0.22)' }}>
              <Lock className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('resetPasswordTitle')}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {t('enterCodeSentTo')} <span className="font-medium" style={{ color: '#FF7A18' }} dir="ltr">{email}</span>
            </p>
          </div>

          <form id="reset-form" onSubmit={handleSubmit} className="space-y-5">
            {/* OTP Input Grid - improved styling */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 text-center">
                {t('verificationCode')}
              </label>
              <div className="flex justify-center gap-3" dir="ltr">
                {code.map((digit, index) => (
                  <div key={index} className="relative">
                    <input
                      id={`reset-code-${index}`}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleCodeInput(index, e.target.value)}
                      onKeyDown={(e) => handleCodeKeyDown(index, e)}
                      onPaste={index === 0 ? handlePasteCode : undefined}
                      className="w-12 h-14 text-center text-xl font-bold border-2 dark:bg-gray-700/50 dark:text-white rounded-xl outline-none transition-all duration-200"
                      style={{
                        borderColor: digit ? '#FF6600' : (isDark ? '#4b5563' : '#e5e7eb'),
                        boxShadow: digit ? '0 0 0 3px rgba(255,102,0,0.15)' : 'none',
                      }}
                      autoFocus={index === 0}
                    />
                    {digit && (
                      <div className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full" style={{ background: '#FF6600' }} />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* New Password */}
            <div>
              <label htmlFor="newPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{t('newPassword')}</label>
              <div className="relative">
                <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none"><Lock className="w-4.5 h-4.5 text-gray-400" /></div>
                <input
                  id="newPassword"
                  type={showNewPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t('enterNewPassword')}
                  className="w-full pe-11 ps-11 py-3.5 bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-xl text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 outline-none transition-all duration-200"
                  onFocus={(e) => { e.target.style.borderColor = '#FF6600'; e.target.style.boxShadow = '0 0 0 3px rgba(255,102,0,0.1)'; }}
                  onBlur={(e) => { e.target.style.borderColor = ''; e.target.style.boxShadow = 'none'; }}
                  minLength={8}
                  required
                />
                <button type="button" onClick={() => setShowNewPassword(!showNewPassword)} className="absolute inset-y-0 end-0 flex items-center pe-3.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                  {showNewPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
              {/* Password strength - gradient bar */}
              {newPassword && (
                <div className="mt-2.5">
                  <div className="flex gap-1.5 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-600">
                    <div
                      className="flex-1 rounded-full transition-all duration-500 ease-out"
                      style={{
                        background: strength.level >= 1 ? strength.gradient : 'transparent',
                        opacity: strength.level >= 1 ? 1 : 0,
                      }}
                    />
                    <div
                      className="flex-1 rounded-full transition-all duration-500 ease-out"
                      style={{
                        background: strength.level >= 2 ? strength.gradient : 'transparent',
                        opacity: strength.level >= 2 ? 1 : 0,
                      }}
                    />
                    <div
                      className="flex-1 rounded-full transition-all duration-500 ease-out"
                      style={{
                        background: strength.level >= 3 ? strength.gradient : 'transparent',
                        opacity: strength.level >= 3 ? 1 : 0,
                      }}
                    />
                  </div>
                  <p className="text-xs mt-1.5 font-medium" style={{ color: strength.color }}>
                    {t(strength.label)}
                  </p>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{t('confirmPassword')}</label>
              <div className="relative">
                <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none"><Lock className="w-4.5 h-4.5 text-gray-400" /></div>
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder={t('confirmPasswordNew')}
                  className="w-full pe-11 ps-11 py-3.5 bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-xl text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 outline-none transition-all duration-200"
                  onFocus={(e) => { e.target.style.borderColor = '#FF6600'; e.target.style.boxShadow = '0 0 0 3px rgba(255,102,0,0.1)'; }}
                  onBlur={(e) => { e.target.style.borderColor = ''; e.target.style.boxShadow = 'none'; }}
                  minLength={8}
                  required
                />
                <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute inset-y-0 end-0 flex items-center pe-3.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                  {showConfirmPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
              {confirmPassword && newPassword === confirmPassword && (
                <p className="text-emerald-500 text-xs mt-1 flex items-center gap-1"><CheckCircle className="w-3 h-3" /> {t('passwordMatch')}</p>
              )}
            </div>

            {/* Submit button */}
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
                <><Lock className="w-4 h-4" /> {t('resetPasswordBtn')}</>
              )}
            </button>
          </form>

          {/* Bottom actions */}
          <div className="mt-6 flex items-center justify-center gap-4">
            <button
              onClick={handleResendCode}
              disabled={resendTimer > 0}
              className="text-sm font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ color: '#FF6600' }}
            >
              <RotateCcw className={`w-3.5 h-3.5 ${resendTimer > 0 ? '' : ''}`} />
              {resendTimer > 0 ? `${t('resendCodeIn')} ${resendTimer}s` : t('resendCode')}
            </button>
            <span className="text-gray-300 dark:text-gray-600">|</span>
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
