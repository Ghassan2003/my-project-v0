import { api } from './client.js';

/** Import/Export orders, items, customs declarations, export. */
export const importExportAPI = {
  getStats: () => api.get('/import-export/stats/'),
  getImportOrders: (params) => api.get('/import-export/import-orders/', { params }),
  createImportOrder: (data) => api.post('/import-export/import-orders/create/', data),
  getImportOrder: (id) => api.get(`/import-export/import-orders/${id}/`),
  changeImportStatus: (id, data) => api.post(`/import-export/import-orders/${id}/change-status/`, data),
  getImportItems: (params) => api.get('/import-export/import-items/', { params }),
  getImportItem: (id) => api.get(`/import-export/import-items/${id}/`),
  getExportOrders: (params) => api.get('/import-export/export-orders/', { params }),
  createExportOrder: (data) => api.post('/import-export/export-orders/create/', data),
  getExportOrder: (id) => api.get(`/import-export/export-orders/${id}/`),
  changeExportStatus: (id, data) => api.post(`/import-export/export-orders/${id}/change-status/`, data),
  getExportItems: (params) => api.get('/import-export/export-items/', { params }),
  getExportItem: (id) => api.get(`/import-export/export-items/${id}/`),
  getCustomsDeclarations: (params) => api.get('/import-export/customs-declarations/', { params }),
  createCustomsDeclaration: (data) => api.post('/import-export/customs-declarations/create/', data),
  getCustomsDeclaration: (id) => api.get(`/import-export/customs-declarations/${id}/`),
  changeCustomsStatus: (id, data) => api.post(`/import-export/customs-declarations/${id}/change-status/`, data),
  export: () => api.get('/import-export/export/', { responseType: 'blob' }),
};