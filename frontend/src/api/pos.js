import { api } from './client.js';

/** POS: shifts, sales, refunds, holds, price lists, promos, loyalty, tables. */
export const posAPI = {
  getStats: () => api.get('/pos/stats/'),
  openShift: (data) => api.post('/pos/shifts/open/', data),
  closeShift: (id, data) => api.post(`/pos/shifts/${id}/close/`, data),
  getShifts: (params) => api.get('/pos/shifts/', { params }),
  getShift: (id) => api.get(`/pos/shifts/${id}/`),
  createSale: (data) => api.post('/pos/sales/create/', data),
  getSales: (params) => api.get('/pos/sales/', { params }),
  getSale: (id) => api.get(`/pos/sales/${id}/`),
  voidSale: (id, data) => api.post(`/pos/sales/${id}/void/`, data),
  getRefunds: (params) => api.get('/pos/refunds/', { params }),
  createRefund: (data) => api.post('/pos/refunds/create/', data),
  getHolds: (params) => api.get('/pos/holds/', { params }),
  createHold: (data) => api.post('/pos/holds/create/', data),
  deleteHold: (id) => api.delete(`/pos/holds/${id}/delete/`),
  getDrawerTransactions: (params) => api.get('/pos/drawer/', { params }),
  createDrawerTransaction: (data) => api.post('/pos/drawer/create/', data),
  export: () => api.get('/pos/export/', { responseType: 'blob' }),
  getRefund: (id) => api.get(`/pos/refunds/${id}/`),
  getHold: (id) => api.get(`/pos/holds/${id}/`),
  getDrawerTransaction: (id) => api.get(`/pos/drawer/${id}/`),

  // Price Lists
  priceLists: () => api.get('/pos/price-lists/'),
  createPriceList: (data) => api.post('/pos/price-lists/', data),
  updatePriceList: (id, data) => api.patch(`/pos/price-lists/${id}/`, data),
  deletePriceList: (id) => api.delete(`/pos/price-lists/${id}/delete/`),

  // Discount Rules
  discountRules: () => api.get('/pos/discount-rules/'),
  createDiscountRule: (data) => api.post('/pos/discount-rules/', data),
  updateDiscountRule: (id, data) => api.patch(`/pos/discount-rules/${id}/`, data),
  deleteDiscountRule: (id) => api.delete(`/pos/discount-rules/${id}/delete/`),
  applyDiscountRules: (params) => api.get('/pos/discount-rules/apply/', { params }),

  // Promo Codes
  promoCodes: () => api.get('/pos/promo-codes/'),
  createPromoCode: (data) => api.post('/pos/promo-codes/', data),
  updatePromoCode: (id, data) => api.patch(`/pos/promo-codes/${id}/`, data),
  deletePromoCode: (id) => api.delete(`/pos/promo-codes/${id}/delete/`),
  validatePromoCode: (data) => api.post('/pos/promo-codes/validate/', data),

  // Loyalty Programs
  loyaltyPrograms: () => api.get('/pos/loyalty-programs/'),
  createLoyaltyProgram: (data) => api.post('/pos/loyalty-programs/', data),
  updateLoyaltyProgram: (id, data) => api.patch(`/pos/loyalty-programs/${id}/`, data),
  deleteLoyaltyProgram: (id) => api.delete(`/pos/loyalty-programs/${id}/delete/`),
  loyaltyBalance: (customerId) => api.get('/pos/loyalty/balance/', { params: { customer_id: customerId } }),
  redeemLoyalty: (data) => api.post('/pos/loyalty/redeem/', data),

  // Restaurant Tables
  tables: () => api.get('/pos/tables/'),
  createTable: (data) => api.post('/pos/tables/', data),
  updateTable: (id, data) => api.patch(`/pos/tables/${id}/`, data),
  updateTableStatus: (id, data) => api.post(`/pos/tables/${id}/status/`, data),

  // Installments
  installments: (params) => api.get('/pos/installments/', { params }),
  installmentStats: () => api.get('/pos/installments/stats/'),
  getInstallmentPlan: (id) => api.get(`/pos/installments/${id}/`),
  getInstallmentPayments: () => api.get('/pos/installment-payments/'),
  getInstallmentPayment: (id) => api.get(`/pos/installment-payments/${id}/`),
  getLoyaltyProgram: (id) => api.get(`/pos/loyalty-programs/${id}/`),
  getLoyaltyTransactions: () => api.get('/pos/loyalty/transactions/'),
};