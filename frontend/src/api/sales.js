import { api } from './client.js';

/** Sales statistics summary. */
export const salesAPI = {
  getStats: () => api.get('/sales/stats/'),
};

/** Customer CRUD: list, detail, create, update, soft-delete. */
export const customersAPI = {
  list: (params) => api.get('/sales/customers/', { params }),
  get: (id) => api.get(`/sales/customers/${id}/`),
  create: (data) => api.post('/sales/customers/', data),
  update: (id, data) => api.patch(`/sales/customers/${id}/`, data),
  softDelete: (id) => api.delete(`/sales/customers/${id}/soft-delete/`),
};

/** Sales orders: list, detail, create, update, delete, status change. */
export const ordersAPI = {
  list: (params) => api.get('/sales/orders/', { params }),
  get: (id) => api.get(`/sales/orders/${id}/`),
  create: (data) => api.post('/sales/orders/create/', data),
  update: (id, data) => api.patch(`/sales/orders/${id}/update/`, data),
  delete: (id) => api.delete(`/sales/orders/${id}/delete/`),
  changeStatus: (id, status) => api.post(`/sales/orders/${id}/change-status/`, { status }),
  getStats: () => api.get('/sales/stats/'),
};

/** Sales returns: list, detail, create, process (approve/reject). */
export const returnsAPI = {
  list: (params) => api.get('/sales/returns/', { params }),
  get: (id) => api.get(`/sales/returns/${id}/`),
  create: (data) => api.post('/sales/returns/', data),
  process: (id, action, notes = '') => api.post(`/sales/returns/${id}/process/`, { action, notes }),
};

/** Delivery orders: list, detail, create, status changes. */
export const deliveriesAPI = {
  list: (params) => api.get('/sales/deliveries/', { params }),
  get: (id) => api.get(`/sales/deliveries/${id}/`),
  create: (data) => api.post('/sales/deliveries/', data),
  changeStatus: (id, status) => api.post(`/sales/deliveries/${id}/status/`, { status }),
};