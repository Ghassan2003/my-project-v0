import { api } from './client.js';

/** Main dashboard stats and live counters. */
export const dashboardAPI = {
  getStats: (params) => api.get('/dashboard/stats/', { params }),
  liveStats: () => api.get('/dashboard/live-stats/'),
};

/** PDF report generation (blob downloads). */
export const pdfAPI = {
  incomeStatement: (params) => api.get('/accounting/reports/income-statement/pdf/', { params, responseType: 'blob' }),
  balanceSheet: () => api.get('/accounting/reports/balance-sheet/pdf/', { responseType: 'blob' }),
  enhancedIncome: (params) => api.get('/reports/income-statement/enhanced/pdf/', { params, responseType: 'blob' }),
  enhancedBalance: (params) => api.get('/reports/balance-sheet/enhanced/pdf/', { params, responseType: 'blob' }),
  cashFlow: (params) => api.get('/reports/cash-flow/pdf/', { params, responseType: 'blob' }),
  moduleReport: (module, params) => api.get(`/reports/pdf/${module}/`, { params, responseType: 'blob' }),
};

/** Excel export endpoints (blob downloads). */
export const exportAPI = {
  users: () => api.get('/auth/users/export/', { responseType: 'blob' }),
  customers: () => api.get('/sales/customers/export/', { responseType: 'blob' }),
  orders: () => api.get('/sales/orders/export/', { responseType: 'blob' }),
  accounts: () => api.get('/accounting/accounts/export/', { responseType: 'blob' }),
  entries: () => api.get('/accounting/entries/export/', { responseType: 'blob' }),
  employees: () => api.get('/hr/employees/export/', { responseType: 'blob' }),
  attendance: (params) => api.get('/hr/attendance/export/', { params, responseType: 'blob' }),
  leaves: () => api.get('/hr/leaves/export/', { responseType: 'blob' }),
  suppliers: () => api.get('/purchases/suppliers/export/', { responseType: 'blob' }),
  purchaseOrders: () => api.get('/purchases/orders/export/', { responseType: 'blob' }),
  projects: () => api.get('/projects/export/', { responseType: 'blob' }),
  invoices: () => api.get('/invoicing/export/', { responseType: 'blob' }),
  payroll: () => api.get('/payroll/export/', { responseType: 'blob' }),
  pos: (params) => api.get('/pos/export/', { params, responseType: 'blob' }),
  payments: (params) => api.get('/payments/export/', { params, responseType: 'blob' }),
};

/** Advanced analytics: ML forecasting, anomaly detection, segments, scores. */
export const analyticsAPI = {
  sales: (params) => api.get('/reports/sales-analytics/', { params }),
  financial: (params) => api.get('/reports/financial-analytics/', { params }),
  hr: (params) => api.get('/reports/hr-analytics/', { params }),

  // ML Forecasting
  salesForecast: () => api.get('/analytics/forecast/sales/'),
  demandForecast: (productId) => api.get('/analytics/forecast/demand/', {
    params: productId ? { product_id: productId } : {},
  }),
  cashflowForecast: () => api.get('/analytics/forecast/cashflow/'),

  // ML Anomaly Detection
  anomalies: (params = {}) => api.get('/analytics/anomalies/', { params }),
  anomalyStats: () => api.get('/analytics/anomalies/stats/'),
  reviewAnomaly: (id, data) => api.post(`/analytics/anomalies/${id}/review/`, data),

  // ML Customer Segments
  customerSegments: () => api.get('/analytics/segments/customers/'),
  segmentSummary: () => api.get('/analytics/segments/customers/summary/'),

  // ML Supplier Scores
  supplierScores: () => api.get('/analytics/suppliers/scores/'),

  // ML Model Metrics
  modelMetrics: () => api.get('/analytics/models/metrics/'),

  // Run ML (admin only)
  runForecast: () => api.post('/analytics/run-forecast/'),
  runAnomalyDetection: () => api.post('/analytics/run-anomaly-detection/'),

  // ML Classification
  classifyInvoiceRisk: (data) => api.post('/analytics/classification/invoice-risk/', data),
};