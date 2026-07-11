import { api } from './client.js';

/** Documents: CRUD, upload, download, categories. */
export const documentsAPI = {
  list: (params) => api.get('/documents/', { params }),
  get: (id) => api.get(`/documents/${id}/`),
  upload: (formData) => api.post('/documents/upload/', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  delete: (id) => api.delete(`/documents/${id}/delete/`),
  download: (id) => api.get(`/documents/${id}/download/`),
  categories: () => api.get('/documents/categories/'),
  getCategory: (id) => api.get(`/documents/categories/${id}/`),
  update: (id, data) => api.patch(`/documents/${id}/update/`, data),
  deleteCategory: (id) => api.delete(`/documents/categories/${id}/delete/`),
};

/** Generic attachments: CRUD, upload, download, bulk delete. */
export const attachmentsAPI = {
  list: (contentType, objectId, params) => api.get('/attachments/', { params: { content_type: contentType, object_id: objectId, ...params } }),
  upload: (formData) => api.post('/attachments/', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  get: (id) => api.get(`/attachments/${id}/`),
  update: (id, data) => api.patch(`/attachments/${id}/`, data),
  delete: (id) => api.delete(`/attachments/${id}/`),
  download: (id) => api.get(`/attachments/${id}/download/`, { responseType: 'blob' }),
  bulkDelete: (ids) => api.post('/attachments/bulk-delete/', { ids }),
};