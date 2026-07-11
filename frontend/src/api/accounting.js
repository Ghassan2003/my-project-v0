import { api } from './client.js';

/** Chart of accounts: CRUD for account records. */
export const accountsAPI = {
  list: (params) => api.get('/accounting/accounts/', { params }),
  get: (id) => api.get(`/accounting/accounts/${id}/`),
  create: (data) => api.post('/accounting/accounts/create/', data),
  update: (id, data) => api.patch(`/accounting/accounts/${id}/update/`, data),
  delete: (id) => api.delete(`/accounting/accounts/${id}/delete/`),
};

/** Journal entries: CRUD, post, reverse (double-entry). */
export const journalEntriesAPI = {
  list: (params) => api.get('/accounting/entries/', { params }),
  get: (id) => api.get(`/accounting/entries/${id}/`),
  create: (data) => api.post('/accounting/entries/create/', data),
  post: (id) => api.post(`/accounting/entries/${id}/post/`),
  reverse: (id) => api.post(`/accounting/entries/${id}/reverse/`),
  update: (id, data) => api.patch(`/accounting/entries/${id}/update/`, data),
};

/** Financial reports: income statement, balance sheet, trial balance, cash flow, VAT. */
export const reportsAPI = {
  incomeStatement: (params) => api.get('/accounting/reports/income-statement/', { params }),
  balanceSheet: (params) => api.get('/accounting/reports/balance-sheet/', { params }),
  // New accounting report APIs
  trialBalance: (params) => api.get('/accounting/reports/trial-balance/', { params }),
  generalLedger: (params) => api.get('/accounting/reports/general-ledger/', { params }),
  cashFlowStatement: (params) => api.get('/accounting/reports/cash-flow/', { params }),
  vatReturn: (params) => api.get('/accounting/reports/vat-return/', { params }),
  arAging: () => api.get('/accounting/reports/ar-aging/'),
  apAging: () => api.get('/accounting/reports/ap-aging/'),
};

/** Accounting dashboard stats. */
export const accountingAPI = {
  getStats: () => api.get('/accounting/stats/'),
};

/** Financial reports (JSON): income, balance, cash flow. */
export const financialReportsAPI = {
  incomeStatement: (params) => api.get('/accounting/reports/income-statement/', { params }),
  balanceSheet: (params) => api.get('/accounting/reports/balance-sheet/', { params }),
  cashFlow: (params) => api.get('/accounting/reports/cash-flow/', { params }),
};

/** Fiscal year/period closure and re-opening. */
export const fiscalClosureAPI = {
  getFiscalYears: (params) => api.get('/accounting/closure/fiscal-years/', { params }),
  createFiscalYear: (data) => api.post('/accounting/closure/fiscal-years/create/', data),
  getFiscalYear: (id) => api.get(`/accounting/closure/fiscal-years/${id}/`),
  closeFiscalYear: (id) => api.post(`/accounting/closure/fiscal-years/${id}/close/`),
  getFiscalPeriod: (id) => api.get(`/accounting/closure/fiscal-periods/${id}/`),
  closeFiscalPeriod: (id) => api.post(`/accounting/closure/fiscal-periods/${id}/close/`),
  reopenFiscalPeriod: (id) => api.post(`/accounting/closure/fiscal-periods/${id}/reopen/`),
  getPeriodBalances: (id) => api.get(`/accounting/closure/fiscal-periods/${id}/balances/`),
};

/** Multi-currency and branch management. */
export const multiCurrencyAPI = {
  getCurrencies: (params) => api.get('/accounting/multi/currencies/', { params }),
  createCurrency: (data) => api.post('/accounting/multi/currencies/create/', data),
  getCurrency: (id) => api.get(`/accounting/multi/currencies/${id}/`),
  updateCurrency: (id, data) => api.patch(`/accounting/multi/currencies/${id}/update/`, data),
  updateExchangeRate: (id, data) => api.post(`/accounting/multi/currencies/${id}/update-rate/`, data),
  getExchangeRates: (id, params) => api.get(`/accounting/multi/currencies/${id}/exchange-rates/`, { params }),
  convertCurrency: (data) => api.post('/accounting/multi/currencies/convert/', data),
  getBranches: (params) => api.get('/accounting/multi/branches/', { params }),
  createBranch: (data) => api.post('/accounting/multi/branches/create/', data),
  getBranch: (id) => api.get(`/accounting/multi/branches/${id}/`),
  updateBranch: (id, data) => api.patch(`/accounting/multi/branches/${id}/update/`, data),
};

/** Cost allocation: cost centers, rules, execute, logs. */
export const costAllocationAPI = {
  getCostCenters: (params) => api.get('/accounting/cost/cost-centers/', { params }),
  createCostCenter: (data) => api.post('/accounting/cost/cost-centers/create/', data),
  getCostCenter: (id) => api.get(`/accounting/cost/cost-centers/${id}/`),
  updateCostCenter: (id, data) => api.patch(`/accounting/cost/cost-centers/${id}/update/`, data),
  getAllocationRules: (params) => api.get('/accounting/cost/allocation-rules/', { params }),
  createAllocationRule: (data) => api.post('/accounting/cost/allocation-rules/create/', data),
  getAllocationRule: (id) => api.get(`/accounting/cost/allocation-rules/${id}/`),
  executeAllocationRule: (id) => api.post(`/accounting/cost/allocation-rules/${id}/execute/`),
  batchExecuteRules: () => api.post('/accounting/cost/allocation-rules/batch-execute/'),
  getAllocationLogs: (params) => api.get('/accounting/cost/allocation-logs/', { params }),
};