/**
 * Authentication context for managing user state across the application.
 * Provides login, logout, token management, and 2FA support.
 */

import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { authAPI, profileAPI } from '../api';
import { ROLE_HOME_MAP, ROLE_LABELS, ROLE_DASHBOARD_NAMES } from '../constants/roles';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [permissions, setPermissions] = useState([]);
  const [pending2FA, setPending2FA] = useState(false);
  const [pending2FAData, setPending2FAData] = useState(null);

  const fetchProfile = useCallback(async () => {
    try {
      const response = await profileAPI.getProfile();
      const userData = {
        ...response.data,
        role_display: ROLE_LABELS[response.data.role] || response.data.role,
      };
      setUser(userData);
      setIsAuthenticated(true);
      setPermissions(response.data.permissions || []);
    } catch (error) {
      // Token might be expired or invalid
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      setUser(null);
      setIsAuthenticated(false);
    } finally {
      setLoading(false);
    }
  }, []);

  // Check for existing token on mount and fetch user profile
  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (token) {
      fetchProfile();
    } else {
      setLoading(false);
    }
  }, [fetchProfile]);

  const login = useCallback(async (username, password, rememberMe = false) => {
    const response = await authAPI.login({ username, password, remember_me: rememberMe });
    const data = response.data;

    // Check if 2FA is required
    if (data.requires_2fa) {
      setPending2FA(true);
      setPending2FAData({
        username,
        temp_token: data.temp_token,
      });
      return { requires_2fa: true };
    }

    // Normal login - store tokens
    const { access, refresh, user: userData } = data;
    localStorage.setItem('access_token', access);
    localStorage.setItem('refresh_token', refresh);

    const userWithRole = {
      ...userData,
      role_display: ROLE_LABELS[userData.role] || userData.role,
    };

    setUser(userWithRole);
    setIsAuthenticated(true);
    setPending2FA(false);
    setPending2FAData(null);

    return userWithRole;
  }, []);

  const verify2FA = useCallback(async (code) => {
    if (!pending2FAData) {
      throw new Error('No pending 2FA request');
    }

    const response = await authAPI.login2FA({
      username: pending2FAData.username,
      code,
      temp_token: pending2FAData.temp_token,
    });

    const { access, refresh, user: userData } = response.data;
    localStorage.setItem('access_token', access);
    localStorage.setItem('refresh_token', refresh);

    const userWithRole = {
      ...userData,
      role_display: ROLE_LABELS[userData.role] || userData.role,
    };

    setUser(userWithRole);
    setIsAuthenticated(true);
    setPending2FA(false);
    setPending2FAData(null);

    return userWithRole;
  }, [pending2FAData]);

  const cancel2FA = useCallback(() => {
    setPending2FA(false);
    setPending2FAData(null);
  }, []);

  const logout = useCallback(async () => {
    const refresh = localStorage.getItem('refresh_token');
    // Clear local state and tokens IMMEDIATELY to prevent stale auth state
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    setUser(null);
    setIsAuthenticated(false);
    setPermissions([]);
    setPending2FA(false);
    setPending2FAData(null);
    // Fire-and-forget: blacklist the refresh token on the backend.
    // Runs after local cleanup so the UI updates instantly.
    if (refresh) {
      try { await authAPI.logout(refresh); } catch { /* ignore */ }
    }
  }, []);

  const updateProfile = useCallback(async (data) => {
    const response = await profileAPI.updateProfile(data);
    const userData = {
      ...response.data.user,
      role_display: ROLE_LABELS[response.data.user.role] || response.data.user.role,
    };
    setUser(userData);
    return userData;
  }, []);

  const changePassword = useCallback(async (data) => {
    await profileAPI.changePassword(data);
  }, []);

  const hasPermission = useCallback((code) => {
    if (!user) return false;
    if (user.role === 'admin') return true;
    return permissions.includes(code);
  }, [user, permissions]);

  /**
   * تحديد الصفحة الرئيسية الافتراضية للمستخدم حسب دوره.
   * يستخدم بعد تسجيل الدخول وعند النقر على الشعار/الرئيسية.
   */
  const getDefaultRoute = useCallback(() => {
    if (!user?.role) return '/dashboard';
    return ROLE_HOME_MAP[user.role] || '/dashboard';
  }, [user?.role]);

  /**
   * الحصول على اسم لوحة التحكم حسب الدور.
   */
  const getDashboardName = useCallback(() => {
    if (!user?.role) return 'لوحة التحكم';
    return ROLE_DASHBOARD_NAMES[user.role] || 'لوحة التحكم';
  }, [user?.role]);

  /**
   * Restore session from localStorage tokens (used after register/invite
   * where tokens were stored but auth state was not yet updated).
   */
  const restoreSession = useCallback(() => {
    const token = localStorage.getItem('access_token');
    if (token) {
      setLoading(true);
      fetchProfile();
    }
  }, [fetchProfile]);

  const value = useMemo(() => ({
    user,
    loading,
    isAuthenticated,
    login,
    logout,
    updateProfile,
    changePassword,
    verify2FA,
    cancel2FA,
    pending2FA,
    pending2FAData,
    hasPermission,
    permissions,
    getDefaultRoute,
    getDashboardName,
    restoreSession,
    isAdmin: user?.role === 'admin',
    isSales: user?.role === 'admin' || user?.role === 'sales',
    isAccountant: user?.role === 'admin' || user?.role === 'accountant',
    isHR: user?.role === 'admin' || user?.role === 'hr',
    isPurchasing: user?.role === 'admin' || user?.role === 'purchasing',
    isProjectManager: user?.role === 'admin' || user?.role === 'project_manager',
    isWarehouse: user?.role === 'admin' || user?.role === 'warehouse',
  }), [user, loading, isAuthenticated, login, logout, updateProfile, changePassword, verify2FA, cancel2FA, pending2FA, pending2FAData, hasPermission, permissions, getDefaultRoute, getDashboardName, restoreSession]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
