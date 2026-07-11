/**
 * Axios API client with JWT token management.
 * Automatically attaches the access token to every request.
 */

import axios from 'axios';
import toast from 'react-hot-toast';

// NOTE: When deploying behind a reverse proxy (e.g. nginx) that serves both
// frontend and backend from the same origin, set VITE_API_BASE_URL to '' (empty)
// so that relative URLs work correctly. If frontend and backend are on different
// origins, set VITE_API_BASE_URL to the full backend URL (e.g. 'http://localhost:8000/api/v1').
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '';

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000, // 15 second timeout
  headers: {
    'Content-Type': 'application/json',
  },
});

// Helper: remove only auth-related keys from localStorage (preserves theme, language, etc.)
function clearAuthData() {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
}

// Request interceptor: attach JWT token to every request
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Token refresh mutex to prevent concurrent refresh requests
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Response interceptor: handle token refresh on 401
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If 401 and we haven't retried yet, try to refresh the token
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        // If already refreshing, queue this request
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then(token => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        }).catch(err => {
          return Promise.reject(err);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = localStorage.getItem('refresh_token');
        if (!refreshToken) {
          // No refresh token, redirect to login
          clearAuthData();
          window.location.href = '/login';
          return Promise.reject(error);
        }

        const response = await axios.post(`${API_BASE_URL}/auth/refresh/`, {
          refresh: refreshToken,
        });

        const { access, refresh } = response.data;
        localStorage.setItem('access_token', access);
        // Save rotated refresh token — SimpleJWT returns a new refresh
        // token when ROTATE_REFRESH_TOKENS=True (prevents reuse attacks)
        if (refresh) {
          localStorage.setItem('refresh_token', refresh);
        }
        originalRequest.headers.Authorization = `Bearer ${access}`;

        processQueue(null, access);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        // Refresh failed, logout the user
        clearAuthData();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    // 403 Forbidden — access denied (role change, permission revocation)
    if (error.response?.status === 403) {
      const locale = localStorage.getItem('erp_locale') || 'ar';
      const messages = {
        ar: 'ليس لديك صلاحية لتنفيذ هذا الإجراء',
        en: 'You do not have permission to perform this action',
      };
      toast.error(messages[locale] || messages.ar);
      return Promise.reject(error);
    }

    return Promise.reject(error);
  }
);

export default api;