/**
 * Centralized error handling utility.
 * Extracts user-friendly error messages from API errors.
 * Supports i18n via optional t() function parameter.
 */

const defaultMessages = {
  network: {
    ar: 'خطأ في الاتصال بالشبكة',
    en: 'Network connection error',
  },
  timeout: {
    ar: 'انتهت مهلة الطلب',
    en: 'Request timed out',
  },
  unknown: {
    ar: 'حدث خطأ غير متوقع',
    en: 'An unexpected error occurred',
  },
  forbidden: {
    ar: 'ليس لديك صلاحية لتنفيذ هذا الإجراء',
    en: 'You do not have permission to perform this action',
  },
  notFound: {
    ar: 'المورد المطلوب غير موجود',
    en: 'The requested resource was not found',
  },
};

function getLocale() {
  return typeof localStorage !== 'undefined'
    ? localStorage.getItem('erp_locale') || 'ar'
    : 'ar';
}

function msg(localeKey, fallbackKey) {
  const locale = getLocale();
  const entry = defaultMessages[localeKey] || defaultMessages.unknown;
  return entry[locale] || entry.ar;
}

export function getErrorMessage(error, fallbackKey = 'error') {
  // Network error (no response)
  if (!error.response) {
    if (error.code === 'ERR_NETWORK') return msg('network');
    if (error.code === 'ECONNABORT') return msg('timeout');
    return error.message || msg('unknown');
  }

  const data = error.response.data;
  const status = error.response.status;

  // 403 Forbidden
  if (status === 403) {
    return data?.detail || msg('forbidden');
  }

  // 404 Not Found
  if (status === 404) {
    return data?.detail || msg('notFound');
  }

  // 422 / 400 Validation errors
  if (data && typeof data === 'object') {
    // DRF format: { "field": ["error message"] }
    const firstKey = Object.keys(data)[0];
    if (Array.isArray(data[firstKey])) {
      return data[firstKey][0];
    }
    // Non-field errors
    if (data.detail) return data.detail;
    if (data.non_field_errors) return data.non_field_errors[0];
    if (data.message) return data.message;
    if (data.error) return data.error;
  }

  return fallbackKey;
}

/**
 * Handle API error: log to console and show toast.
 * @param {Error} error - The error object
 * @param {object} toast - react-hot-toast instance
 * @param {function} [t] - Optional i18n translate function
 * @param {string} [fallback='error'] - Fallback translation key
 */
export function handleApiError(error, toast, t, fallback = 'error') {
  const message = getErrorMessage(error, t ? t(fallback) : fallback);
  if (process.env.NODE_ENV === 'development') {
    console.error('[API Error]', error.response?.status, error.response?.data || error.message);
  }
  toast.error(message);
  return message;
}