import { api } from './client.js';

/** Audit log: list, stats, clear old entries. */
export const auditLogAPI = {
  list: (params) => api.get('/audit-log/', { params }),
  stats: () => api.get('/audit-log/stats/'),
  clear: (days) => api.delete('/audit-log/clear/', { params: { days } }),
};

/** Database backup: list, create, download, restore, delete. */
export const backupAPI = {
  list: (params) => api.get('/maintenance/backups/', { params }),
  stats: () => api.get('/maintenance/backups/stats/'),
  create: (data) => api.post('/maintenance/backups/create/', data),
  download: (id) => api.get(`/maintenance/backups/${id}/download/`, { responseType: 'blob' }),
  restore: (id) => api.post(`/maintenance/backups/${id}/restore/`),
  delete: (id) => api.delete(`/maintenance/backups/${id}/delete/`),
};

/** Error log viewer: list, detail, resolve, batch resolve, clear. */
export const errorLogAPI = {
  list: (params) => api.get('/maintenance/errors/', { params }),
  stats: () => api.get('/maintenance/errors/stats/'),
  detail: (id) => api.get(`/maintenance/errors/${id}/`),
  resolve: (id, data) => api.post(`/maintenance/errors/${id}/resolve/`, data),
  batchResolve: (data) => api.post('/maintenance/errors/batch-resolve/', data),
  clear: (days) => api.delete('/maintenance/errors/clear/', { params: { days } }),
};

/** System settings: get, update, number format preview. */
export const settingsAPI = {
  get: () => api.get('/maintenance/settings/'),
  update: (data) => api.put('/maintenance/settings/', data),
  numberPreview: () => api.get('/maintenance/settings/number-preview/'),
};

/** Cron jobs: CRUD, toggle, run now. */
export const cronJobAPI = {
  list: (params) => api.get('/maintenance/cron-jobs/', { params }),
  stats: () => api.get('/maintenance/cron-jobs/stats/'),
  create: (data) => api.post('/maintenance/cron-jobs/create/', data),
  detail: (id) => api.get(`/maintenance/cron-jobs/${id}/`),
  update: (id, data) => api.put(`/maintenance/cron-jobs/${id}/`, data),
  delete: (id) => api.delete(`/maintenance/cron-jobs/${id}/`),
  toggle: (id, data) => api.post(`/maintenance/cron-jobs/${id}/toggle/`, data),
  runNow: (id) => api.post(`/maintenance/cron-jobs/${id}/run-now/`),
};

/** AI chatbot: conversations, messages. */
export const chatbotAPI = {
  listConversations: () => api.get('/chatbot/conversations/'),
  getConversation: (id) => api.get(`/chatbot/conversations/${id}/`),
  createConversation: (data) => api.post('/chatbot/conversations/', data),
  deleteConversation: (id) => api.delete(`/chatbot/conversations/${id}/`),
  sendMessage: (data) => api.post('/chatbot/chat/', data),
};

/** System info endpoint. */
export const systemAPI = {
  info: () => api.get('/system/info/'),
};