import { api } from './client.js';

/** Startup finance: profiles, funding, burn rate, subscriptions, KPIs. */
export const startupFinanceAPI = {
  getDashboard: (params = {}) => api.get('/startup-finance/dashboard/', { params }),

  // Startup Profiles
  getProfiles: (params = {}) => api.get('/startup-finance/profiles/', { params }),
  getProfile: (id) => api.get(`/startup-finance/profiles/${id}/`),
  createProfile: (data) => api.post('/startup-finance/profiles/', data),
  updateProfile: (id, data) => api.patch(`/startup-finance/profiles/${id}/`, data),

  // Funding Rounds
  getFundingRounds: (params = {}) => api.get('/startup-finance/funding-rounds/', { params }),
  createFundingRound: (data) => api.post('/startup-finance/funding-rounds/', data),
  updateFundingRound: (id, data) => api.patch(`/startup-finance/funding-rounds/${id}/`, data),
  deleteFundingRound: (id) => api.delete(`/startup-finance/funding-rounds/${id}/`),

  // Burn Rate
  getBurnRateEntries: (params = {}) => api.get('/startup-finance/burn-rate/', { params }),
  createBurnRateEntry: (data) => api.post('/startup-finance/burn-rate/', data),

  // Subscription Plans
  getSubscriptionPlans: (params = {}) => api.get('/startup-finance/subscription-plans/', { params }),
  createSubscriptionPlan: (data) => api.post('/startup-finance/subscription-plans/', data),

  // Subscriptions
  getSubscriptions: (params = {}) => api.get('/startup-finance/subscriptions/', { params }),
  createSubscription: (data) => api.post('/startup-finance/subscriptions/', data),
  updateSubscription: (id, data) => api.patch(`/startup-finance/subscriptions/${id}/`, data),

  // Customer Metrics
  getCustomerMetrics: (params = {}) => api.get('/startup-finance/customer-metrics/', { params }),
  createCustomerMetric: (data) => api.post('/startup-finance/customer-metrics/', data),

  // Financial Entries
  getFinancialEntries: (params = {}) => api.get('/startup-finance/entries/', { params }),
  createFinancialEntry: (data) => api.post('/startup-finance/entries/', data),

  // KPIs
  getKPIs: (params = {}) => api.get('/startup-finance/kpis/', { params }),
  calculateKPIs: (data) => api.post('/startup-finance/calculate-kpis/', data),
};