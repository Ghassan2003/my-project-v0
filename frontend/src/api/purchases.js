import { api } from './client.js';

/** Suppliers: CRUD, soft-delete, restore. */
export const suppliersAPI = {
  list: (params) => api.get('/purchases/suppliers/', { params }),
  get: (id) => api.get(`/purchases/suppliers/${id}/`),
  create: (data) => api.post('/purchases/suppliers/', data),
  update: (id, data) => api.patch(`/purchases/suppliers/${id}/`, data),
  softDelete: (id) => api.delete(`/purchases/suppliers/${id}/soft-delete/`),
  restore: (id) => api.post(`/purchases/suppliers/${id}/restore/`),
};

/** Purchase orders: CRUD, status changes, stats. */
export const purchaseOrdersAPI = {
  list: (params) => api.get('/purchases/orders/', { params }),
  get: (id) => api.get(`/purchases/orders/${id}/`),
  create: (data) => api.post('/purchases/orders/create/', data),
  update: (id, data) => api.patch(`/purchases/orders/${id}/update/`, data),
  delete: (id) => api.delete(`/purchases/orders/${id}/delete/`),
  changeStatus: (id, status) => api.post(`/purchases/orders/${id}/change-status/`, { status }),
  getStats: () => api.get('/purchases/stats/'),
};

/** Purchase requisitions: list, create, approve, convert to PO, delete. */
export const purchaseRequisitionsAPI = {
  list: (params) => api.get('/purchases/requisitions/', { params }),
  create: (data) => api.post('/purchases/requisitions/', data),
  get: (id) => api.get(`/purchases/requisitions/${id}/`),
  approve: (id, data) => api.post(`/purchases/requisitions/${id}/approve/`, data),
  convert: (id, data) => api.post(`/purchases/requisitions/${id}/convert/`, data),
  delete: (id) => api.delete(`/purchases/requisitions/${id}/delete/`),
};