import { api } from './client.js';

/** Product catalog: CRUD operations. */
export const productsAPI = {
  list: (params) => api.get('/sales/products/', { params }),
  get: (id) => api.get(`/sales/products/${id}/`),
  create: (data) => api.post('/sales/products/', data),
  update: (id, data) => api.patch(`/sales/products/${id}/`, data),
  delete: (id) => api.delete(`/sales/products/${id}/`),
};