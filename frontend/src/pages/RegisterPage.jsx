/**
 * Business owner registration page.
 * Allows creating the first admin account for a new company.
 * Features: split-screen layout, availability check, form validation,
 * password strength, auto-login on success, i18n, RTL, dark mode.
 */

import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useI18n } from '../i18n/I18nContext';
import { useAuth } from '../context/AuthContext';
import { authAPI } from '../api';
import { Eye, EyeOff, Loader2, Building2, UserPlus, ShieldAlert, ArrowLeft, CheckCircle, User, Mail, Phone, Lock, Crown, Users, MailOpen, ShieldCheck, Package } from 'lucide-react';
import toast from 'react-hot-toast';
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

const permissionIcons = {
  permFullAccess: Crown,
  permAddEmployee: Users,
  permInviteUser: MailOpen,
  permManagePermissions: ShieldCheck,
  permAllModules: Package,
};

export default function RegisterPage() {
  const { t, isRTL, isDark } = useI18n();
  const { restoreSession } = useAuth();
  const navigate = useNavigate();

  const [registrationAvailable, setRegistrationAvailable] = useState(true);
  const [checkingAvailability, setCheckingAvailability] = useState(true);
  const [formData, setFormData] = useState({
    username: '', email: '', password: '', password_confirm: '',
    first_name: '', last_name: '', phone: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [success, setSuccess] = useState(false);

  useEffect(() => { checkRegistrationAvailability(); }, []);

  const checkRegistrationAvailability = async () => {
    setCheckingAvailability(true);
    try {
      const response = await authAPI.checkRegistrationAvailability();
      setRegistrationAvailable(response.data.registration_available);
    } catch {
      setRegistrationAvailable(true);
    } finally {
      setCheckingAvailability(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const strength = getPasswordStrength(formData.password);

  const validate = () => {
    const newErrors = {};
    if (!formData.first_name.trim()) newErrors.first_name = t('required');
    if (!formData.last_name.trim()) newErrors.last_name = t('required');
    if (!formData.username.trim()) newErrors.username = t('usernameRequired');
    if (!formData.email.trim()) newErrors.email = t('required');
    if (!formData.password) newErrors.password = t('passwordRequired');
    else if (formData.password.length < 8) newErrors.password = t('passwordMinLength');
    if (!formData.password_confirm) newErrors.password_confirm = t('required');
    else if (formData.password !== formData.password_confirm) newErrors.password_confirm = t('passwordMismatch');
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    try {
      const response = await authAPI.registerOwner({
        username: formData.username, email: formData.email,
        password: formData.password, password_confirm: formData.password_confirm,
        first_name: formData.first_name, last_name: formData.last_name, phone: formData.phone,
      });
      const { access, refresh } = response.data;
      localStorage.setItem('access_token', access);
      localStorage.setItem('refresh_token', refresh);
      toast.success(t('registerSuccess'));
      restoreSession();
      navigate('/dashboard', { replace: true });
    } catch (error) {
      const errorData = error.response?.data;
      let errorMsg = t('error');
      if (errorData) {
        if (errorData.error) errorMsg = errorData.error;
        else if (errorData.detail) errorMsg = errorData.detail;
        else if (errorData.username) errorMsg = Array.isArray(errorData.username) ? errorData.username[0] : errorData.username;
        else if (errorData.email) errorMsg = Array.isArray(errorData.email) ? errorData.email[0] : errorData.email;
        else if (errorData.non_field_errors) errorMsg = Array.isArray(errorData.non_field_errors) ? errorData.non_field_errors[0] : errorData.non_field_errors;
        else if (errorData.password) errorMsg = Array.isArray(errorData.password) ? errorData.password[0] : errorData.password;
        else if (errorData.password_confirm) errorMsg = Array.isArray(errorData.password_confirm) ? errorData.password_confirm[0] : errorData.password_confirm;
      }
      toast.error(errorMsg);
      setErrors({ general: errorMsg });
    } finally {
      setLoading(false);
    }
  };

  const inputClass = (field) =>
    `w-full pe-4 ps-11 py-3.5 bg-gray-50 dark:bg-gray-700/50 border ${errors[field] ? 'border-red-300 dark:border-red-600' : 'border-gray-200 dark:border-gray-600'} rounded-xl text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 outline-none transition-all duration-200`;

  const focusProps = (field) => ({
    onFocus: (e) => { if (!errors[field]) { e.target.style.borderColor = '#FF6600'; e.target.style.boxShadow = '0 0 0 3px rgba(255,102,0,0.1)'; } },
    onBlur: (e) => { e.target.style.borderColor = ''; e.target.style.boxShadow = 'none'; },
  });

  // Loading state
  if (checkingAvailability) {
    return (
      <AuthLayout>
        <div className="text-center py-12">
          <Loader2 className="w-10 h-10 animate-spin mx-auto mb-4" style={{ color: '#FF6600' }} />
          <p className="text-gray-500 dark:text-gray-400">{t('loading')}</p>
        </div>
      </AuthLayout>
    );
  }

  // Registration not available
  if (!registrationAvailable) {
    return (
      <AuthLayout>
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          <div className="h-1.5" style={{ background: 'linear-gradient(90deg, #FF7A18, #FFB84D)' }} />
          <div className="p-8 sm:p-10 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/30 text-amber-500 dark:text-amber-400 mb-5">
              <ShieldAlert className="w-8 h-8" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-2">{t('registrationNotAvailable')}</h2>
            <p className="text-gray-500 dark:text-gray-400 mb-6 text-sm">{t('registrationNotAvailableDesc')}</p>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 text-white px-6 py-3 rounded-xl font-medium shadow-lg transition-all duration-300"
              style={{ background: 'linear-gradient(135deg, #FF7A18, #FFB84D)', boxShadow: '0 4px 20px rgba(255,122,24,0.25)' }}
            >
              <ArrowLeft className={`w-4 h-4 ${isRTL ? 'rotate-180' : ''}`} />
              {t('backToLogin')}
            </Link>
          </div>
        </div>
      </AuthLayout>
    );
  }

  // Success state
  if (success) {
    return (
      <AuthLayout>
        <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
          <div className="h-1.5" style={{ background: 'linear-gradient(90deg, #FF7A18, #FFB84D)' }} />
          <div className="p-8 sm:p-10 text-center">
            <div className="relative inline-block mb-6">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-emerald-100 dark:bg-emerald-900/30 text-emerald-500 dark:text-emerald-400">
                <CheckCircle className="w-10 h-10" />
              </div>
              <div className="absolute -inset-2 rounded-full border-2 border-emerald-200 dark:border-emerald-700 animate-ping opacity-20" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-2">{t('registerSuccess')}</h2>
            <p className="text-gray-500 dark:text-gray-400 text-sm">{t('loading')}</p>
          </div>
        </div>
      </AuthLayout>
    );
  }

  const permissions = [
    { key: 'permFullAccess', icon: '🔒' },
    { key: 'permAddEmployee', icon: '👥' },
    { key: 'permInviteUser', icon: '✉️' },
    { key: 'permManagePermissions', icon: '🛡️' },
    { key: 'permAllModules', icon: '📦' },
  ];

  return (
    <AuthLayout>
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-100 dark:border-gray-700 overflow-hidden">
        {/* Gradient top border */}
        <div className="h-1.5" style={{ background: 'linear-gradient(90deg, #FF7A18, #FFB84D)' }} />
        <div className="p-8 sm:p-10">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl text-white mb-3 shadow-lg" style={{ background: 'linear-gradient(135deg, #FF7A18, #FFB84D)', boxShadow: '0 8px 28px rgba(255,122,24,0.22)' }}>
              <Building2 className="w-7 h-7" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{t('createAdminAccount')}</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t('registerSubtitle')}</p>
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

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* First & Last Name */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="first_name" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('firstName')} *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none">
                    <User className="w-4 h-4 text-gray-400" />
                  </div>
                  <input id="first_name" name="first_name" type="text" value={formData.first_name} onChange={handleChange} className={inputClass('first_name')} {...focusProps('first_name')} />
                </div>
                {errors.first_name && <p className="text-red-500 dark:text-red-400 text-xs mt-1">{errors.first_name}</p>}
              </div>
              <div>
                <label htmlFor="last_name" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  {t('lastName')} *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none">
                    <User className="w-4 h-4 text-gray-400" />
                  </div>
                  <input id="last_name" name="last_name" type="text" value={formData.last_name} onChange={handleChange} className={inputClass('last_name')} {...focusProps('last_name')} />
                </div>
                {errors.last_name && <p className="text-red-500 dark:text-red-400 text-xs mt-1">{errors.last_name}</p>}
              </div>
            </div>

            {/* Username */}
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('username')} *</label>
              <div className="relative">
                <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none"><User className="w-4 h-4 text-gray-400" /></div>
                <input id="username" name="username" type="text" value={formData.username} onChange={handleChange} placeholder={t('enterUsername')} className={inputClass('username')} autoComplete="username" dir="ltr" {...focusProps('username')} />
              </div>
              {errors.username && <p className="text-red-500 dark:text-red-400 text-xs mt-1">{errors.username}</p>}
            </div>

            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('email')} *</label>
              <div className="relative">
                <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none"><Mail className="w-4 h-4 text-gray-400" /></div>
                <input id="email" name="email" type="email" value={formData.email} onChange={handleChange} className={inputClass('email')} dir="ltr" autoComplete="email" {...focusProps('email')} />
              </div>
              {errors.email && <p className="text-red-500 dark:text-red-400 text-xs mt-1">{errors.email}</p>}
            </div>

            {/* Phone */}
            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('phone')}</label>
              <div className="relative">
                <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none"><Phone className="w-4 h-4 text-gray-400" /></div>
                <input id="phone" name="phone" type="tel" value={formData.phone} onChange={handleChange} className={inputClass('phone')} dir="ltr" {...focusProps('phone')} />
              </div>
            </div>

            {/* Password */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('password')} *</label>
              <div className="relative">
                <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none"><Lock className="w-4 h-4 text-gray-400" /></div>
                <input id="password" name="password" type={showPassword ? 'text' : 'password'} value={formData.password} onChange={handleChange} placeholder={t('enterPassword')} className={`${inputClass('password')} pe-11`} autoComplete="new-password" {...focusProps('password')} />
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute inset-y-0 end-0 flex items-center pe-3.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password && <p className="text-red-500 dark:text-red-400 text-xs mt-1">{errors.password}</p>}
              {/* Password strength - gradient bar */}
              {formData.password && (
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
              <label htmlFor="password_confirm" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{t('confirmPassword')} *</label>
              <div className="relative">
                <div className="absolute inset-y-0 start-0 flex items-center ps-3.5 pointer-events-none"><Lock className="w-4 h-4 text-gray-400" /></div>
                <input id="password_confirm" name="password_confirm" type={showConfirmPassword ? 'text' : 'password'} value={formData.password_confirm} onChange={handleChange} className={`${inputClass('password_confirm')} pe-11`} autoComplete="new-password" {...focusProps('password_confirm')} />
                <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute inset-y-0 end-0 flex items-center pe-3.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {errors.password_confirm && <p className="text-red-500 dark:text-red-400 text-xs mt-1">{errors.password_confirm}</p>}
              {formData.password_confirm && formData.password === formData.password_confirm && (
                <p className="text-emerald-500 text-xs mt-1 flex items-center gap-1"><CheckCircle className="w-3 h-3" /> {t('passwordMatch')}</p>
              )}
            </div>

            {/* Permissions preview - role selection cards */}
            <div className="rounded-xl p-4 space-y-3 border" style={{
              background: isDark ? 'rgba(0,51,102,0.08)' : 'rgba(0,51,102,0.03)',
              borderColor: isDark ? 'rgba(0,51,102,0.2)' : 'rgba(0,51,102,0.08)',
            }}>
              <p className="text-xs font-semibold" style={{ color: '#FF7A18' }}>{t('permissionsLabel')}</p>
              <div className="flex flex-wrap gap-2">
                {permissions.map((perm) => {
                  const PermIcon = permissionIcons[perm.key];
                  return (
                    <span key={perm.key} className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg border transition-all duration-200 hover:shadow-sm cursor-default"
                      style={{
                        background: isDark ? 'rgba(0,51,102,0.15)' : 'rgba(0,51,102,0.05)',
                        color: isDark ? '#FFB84D' : '#FF7A18',
                        borderColor: isDark ? 'rgba(0,51,102,0.25)' : 'rgba(0,51,102,0.1)',
                      }}
                    >
                      <span>{perm.icon}</span> {t(perm.key)}
                    </span>
                  );
                })}
              </div>
            </div>

            {/* Submit */}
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
                <><UserPlus className="w-5 h-5" /> {t('registerButton')}</>
              )}
            </button>
          </form>

          {/* Login link */}
          <p className="text-center text-sm text-gray-500 dark:text-gray-400 mt-6">
            {t('alreadyHaveAccount')}{' '}
            <Link to="/login" className="font-medium transition-colors hover:underline" style={{ color: '#FF6600' }}>
              {t('backToLogin')}
            </Link>
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
