/**
 * Login page with username/password + 2FA authentication.
 * Features: split-screen layout, form validation, error handling, 2FA verification step,
 * dark mode support, RTL support, and i18n (Arabic/English).
 */

import { useState } from 'react';
import { useNavigate, Navigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/I18nContext';
import { useTheme } from '../context/ThemeContext';
import { Eye, EyeOff, Loader2, Smartphone, ArrowRight, User, Lock, ChevronDown, ChevronUp } from 'lucide-react';
import toast from 'react-hot-toast';
import AuthLayout from '../components/AuthLayout';

export default function LoginPage() {
  const { login, verify2FA, cancel2FA, isAuthenticated, pending2FA, pending2FAData, getDefaultRoute } = useAuth();
  const { t, isRTL } = useI18n();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  // Login form state
  const [formData, setFormData] = useState({ username: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [rememberMe, setRememberMe] = useState(false);
  const [showDemo, setShowDemo] = useState(false);

  // 2FA state
  const [twoFACode, setTwoFACode] = useState(['', '', '', '', '', '']);
  const [twoFALoading, setTwoFALoading] = useState(false);

  // Redirect if already authenticated
  if (isAuthenticated) {
    return <Navigate to={getDefaultRoute()} replace />;
  }

  const validate = () => {
    const newErrors = {};
    if (!formData.username.trim()) newErrors.username = t('usernameRequired');
    if (!formData.password) newErrors.password = t('passwordRequired');
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const result = await login(formData.username, formData.password, rememberMe);
      if (result.requires_2fa) {
        toast.success(t('enter2FACode'));
      } else {
        toast.success(t('loginSuccess'));
        if (result.must_change_password) {
          navigate('/profile');
        } else {
          navigate(getDefaultRoute());
        }
      }
    } catch (error) {
      const errorMessage = error.response?.data?.detail || t('loginFailed');
      toast.error(errorMessage);
      setErrors({ general: errorMessage });
    } finally {
      setLoading(false);
    }
  };

  const handle2FASubmit = async (e) => {
    e.preventDefault();
    const code = twoFACode.join('');
    if (code.length !== 6) {
      toast.error(t('invalid2FALength'));
      return;
    }

    setTwoFALoading(true);
    try {
      const user = await verify2FA(code);
      toast.success(t('loginSuccess'));
      if (user.must_change_password) {
        navigate('/profile');
      } else {
        navigate(getDefaultRoute());
      }
    } catch (error) {
      toast.error(error.response?.data?.error || t('invalid2FACode'));
      setTwoFACode(['', '', '', '', '', '']);
      setTimeout(() => { document.getElementById('2fa-0')?.focus(); }, 100);
    } finally {
      setTwoFALoading(false);
    }
  };

  const handle2FAInput = (index, value) => {
    if (value.length > 1) value = value.slice(-1);
    if (!/^\d*$/.test(value)) return;
    const newCode = [...twoFACode];
    newCode[index] = value;
    setTwoFACode(newCode);
    if (value && index < 5) {
      document.getElementById(`2fa-${index + 1}`)?.focus();
    }
  };

  const handle2FAKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !twoFACode[index] && index > 0) {
      document.getElementById(`2fa-${index - 1}`)?.focus();
    }
    if (e.key === 'Enter' && twoFACode.join('').length === 6) {
      handle2FASubmit(e);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handlePaste2FA = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    const newCode = [...twoFACode];
    for (let i = 0; i < pasted.length; i++) newCode[i] = pasted[i];
    setTwoFACode(newCode);
    if (pasted.length >= 6) document.getElementById('2fa-5')?.focus();
  };

  const fillDemo = (user, pass) => {
    setFormData({ username: user, password: pass });
    setErrors({});
  };

  // ===== 2FA Verification Screen =====
  if (pending2FA) {
    return (
      <AuthLayout>
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          {/* Gradient top border */}
          <div className="h-1.5" style={{ background: 'linear-gradient(90deg, #FF7A18, #FFB84D)' }} />
          <div className="p-8 sm:p-10">
            {/* Header */}
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl text-white mb-4 shadow-lg" style={{ background: 'linear-gradient(135deg, #FF7A18, #FFB84D)', boxShadow: '0 12px 32px rgba(255,122,24,0.22)' }}>
                <Smartphone className="w-8 h-8" />
              </div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('twoFactorAuth')}</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">{t('twoFactorOpenApp')}</p>
            </div>

            {/* User info */}
            <div className="text-center mb-6">
              <div className="w-14 h-14 mx-auto mb-3 rounded-full flex items-center justify-center border-2" style={{ background: 'linear-gradient(135deg, rgba(0,51,102,0.1), rgba(255,102,0,0.1))', borderColor: 'rgba(0,51,102,0.2)' }}>
                <span className="text-xl font-bold" style={{ color: '#FF7A18' }}>
                  {pending2FAData?.username?.[0]?.toUpperCase() || '?'}
                </span>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {t('twoFactorWelcome')} <span className="font-semibold text-gray-900 dark:text-gray-100">{pending2FAData?.username}</span>
              </p>
            </div>

            {/* 2FA Code Input */}
            <form onSubmit={handle2FASubmit} className="space-y-6">
              <div className="flex justify-center gap-2.5" dir="ltr">
                {twoFACode.map((digit, index) => (
                  <input
                    key={index}
                    id={`2fa-${index}`}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handle2FAInput(index, e.target.value)}
                    onKeyDown={(e) => handle2FAKeyDown(index, e)}
                    onPaste={handlePaste2FA}
                    className="w-12 h-14 text-center text-xl font-bold border-2 border-gray-200 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded-xl outline-none transition-all duration-200"
                    style={{
                      borderColor: digit ? '#FF6600' : undefined,
                      boxShadow: digit ? '0 0 0 3px rgba(255,102,0,0.15)' : undefined,
                    }}
                    autoFocus={index === 0}
                  />
                ))}
              </div>

              <button
                type="submit"
                disabled={twoFALoading || twoFACode.join('').length !== 6}
                className="w-full text-white font-semibold py-3.5 rounded-xl shadow-lg transition-all duration-300 disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed flex items-center justify-center gap-2"
                style={{
                  background: 'linear-gradient(135deg, #FF7A18, #FFB84D)',
                  boxShadow: '0 4px 20px rgba(255,122,24,0.25)',
                }}
              >
                {twoFALoading ? (
                  <><Loader2 className="w-5 h-5 animate-spin" /> {t('verifying')}</>
                ) : (
                  <><ArrowRight className="w-5 h-5" /> {t('verifyButton')}</>
                )}
              </button>

              <button
                type="button"
                onClick={cancel2FA}
                className="w-full text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 font-medium py-2 text-sm transition-colors"
              >
                {t('backToLogin')}
              </button>
            </form>
          </div>
        </div>
      </AuthLayout>
    );
  }

  // ===== Normal Login Screen =====
  return (
    <AuthLayout>
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        {/* Gradient top border */}
        <div className="h-1.5" style={{ background: 'linear-gradient(90deg, #FF7A18, #FFB84D)' }} />
        <div className="p-8 sm:p-10">
          {/* Header with welcome avatar */}
          <div className="text-center mb-8">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center border-2" style={{ background: 'linear-gradient(135deg, rgba(0,51,102,0.08), rgba(255,102,0,0.08))', borderColor: 'rgba(0,51,102,0.15)' }}>
              <User className="w-7 h-7" style={{ color: '#FF7A18' }} />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('welcomeBack')}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('loginDesc')}</p>
          </div>

          {/* General error - glass effect */}
          {errors.general && (
            <div className="mb-5 px-4 py-3 rounded-xl text-sm backdrop-blur-sm"
              style={{
                background: isDark ? 'rgba(127,29,29,0.2)' : 'rgba(254,226,226,0.8)',
                border: '1px solid',
                borderColor: isDark ? 'rgba(153,27,27,0.3)' : 'rgba(248,113,113,0.3)',
                color: '#ef4444',
              }}
            >
              {errors.general}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Username */}
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                {t('username')}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none">
                  <User className="w-4.5 h-4.5 text-gray-400" />
                </div>
                <input
                  id="username"
                  name="username"
                  type="text"
                  value={formData.username}
                  onChange={handleChange}
                  placeholder={t('enterUsername')}
                  className={`w-full pe-4 ps-11 py-3.5 bg-gray-50 dark:bg-gray-700/50 border ${errors.username ? 'border-red-300 dark:border-red-600' : 'border-gray-200 dark:border-gray-600'} rounded-xl text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 outline-none transition-all duration-200`}
                  style={{
                    boxShadow: errors.username ? 'none' : 'none',
                  }}
                  onFocus={(e) => { if (!errors.username) { e.target.style.borderColor = '#FF6600'; e.target.style.boxShadow = '0 0 0 3px rgba(255,102,0,0.1)'; } }}
                  onBlur={(e) => { e.target.style.borderColor = errors.username ? '' : ''; e.target.style.boxShadow = 'none'; }}
                  autoComplete="username"
                />
              </div>
              {errors.username && <p className="text-red-500 dark:text-red-400 text-xs mt-1">{errors.username}</p>}
            </div>

            {/* Password */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                {t('password')}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none">
                  <Lock className="w-4.5 h-4.5 text-gray-400" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={formData.password}
                  onChange={handleChange}
                  placeholder={t('enterPassword')}
                  className={`w-full pe-11 ps-11 py-3.5 bg-gray-50 dark:bg-gray-700/50 border ${errors.password ? 'border-red-300 dark:border-red-600' : 'border-gray-200 dark:border-gray-600'} rounded-xl text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 outline-none transition-all duration-200`}
                  onFocus={(e) => { if (!errors.password) { e.target.style.borderColor = '#FF6600'; e.target.style.boxShadow = '0 0 0 3px rgba(255,102,0,0.1)'; } }}
                  onBlur={(e) => { e.target.style.borderColor = errors.password ? '' : ''; e.target.style.boxShadow = 'none'; }}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 end-0 flex items-center pe-3.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4.5 h-4.5" /> : <Eye className="w-4.5 h-4.5" />}
                </button>
              </div>
              {errors.password && <p className="text-red-500 dark:text-red-400 text-xs mt-1">{errors.password}</p>}
            </div>

            {/* Remember me + Forgot password */}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 dark:border-gray-600 focus:ring-[#FF6600] dark:bg-gray-700"
                  style={{ accentColor: '#FF6600' }}
                />
                <span className="text-sm text-gray-600 dark:text-gray-400">{t('rememberMe')}</span>
              </label>
              <Link
                to="/forgot-password"
                className="text-sm font-medium transition-colors hover:underline"
                style={{ color: '#FF6600' }}
              >
                {t('forgotPasswordLink')}
              </Link>
            </div>

            {/* Submit button - gradient with hover glow */}
            <button
              type="submit"
              disabled={loading}
              className="w-full text-white font-semibold py-3.5 rounded-xl shadow-lg transition-all duration-300 disabled:opacity-50 disabled:shadow-none flex items-center justify-center gap-2 disabled:cursor-not-allowed"
              style={{
                background: loading
                  ? 'linear-gradient(135deg, #6b7280, #9ca3af)'
                  : 'linear-gradient(135deg, #FF7A18, #FFB84D)',
                boxShadow: loading ? 'none' : '0 4px 20px rgba(255,102,0,0.25)',
              }}
            >
              {loading ? (
                <><Loader2 className="w-5 h-5 animate-spin" /> {t('loggingIn')}</>
              ) : (
                t('loginButton')
              )}
            </button>
          </form>

          {/* Register link */}
          <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-6">
            {t('noAccount')}{' '}
            <Link to="/register" className="font-medium transition-colors hover:underline" style={{ color: '#FF6600' }}>
              {t('createAccount')}
            </Link>
          </p>

          {/* Demo credentials box (collapsible) - development only */}
          {import.meta.env.DEV && (
          <div className="mt-6 rounded-2xl overflow-hidden border border-gray-100 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setShowDemo(!showDemo)}
              className="w-full flex items-center justify-between px-5 py-3 text-sm font-medium transition-all duration-200"
              style={{
                background: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,51,102,0.03)',
                color: isDark ? '#d1d5db' : '#4b5563',
              }}
            >
              <span className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ background: '#FF6600', opacity: 0.6 }} />
                {t('demoInfo')}
              </span>
              {showDemo ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {showDemo && (
              <div className="px-5 pb-4 pt-2" style={{ background: isDark ? 'rgba(255,255,255,0.02)' : 'rgba(0,51,102,0.02)' }}>
                <button
                  type="button"
                  onClick={() => fillDemo('admin', 'admin123')}
                  className="w-full flex items-center justify-between px-4 py-3 bg-white dark:bg-gray-700/80 rounded-xl border border-gray-100 dark:border-gray-600 hover:border-[#FF6600]/30 dark:hover:border-[#FF6600]/30 transition-all duration-200 shadow-sm hover:shadow-md"
                >
                  <div className="text-start">
                    <p className="text-xs font-medium text-gray-400 dark:text-gray-500">{t('demoUser')}</p>
                    <p className="text-sm font-mono text-gray-900 dark:text-gray-100 font-medium">admin</p>
                  </div>
                  <div className="text-end">
                    <p className="text-xs font-medium text-gray-400 dark:text-gray-500">{t('demoPass')}</p>
                    <p className="text-sm font-mono text-gray-900 dark:text-gray-100 font-medium">admin123</p>
                  </div>
                </button>
              </div>
            )}
          </div>
          )}
        </div>
      </div>
    </AuthLayout>
  );
}
