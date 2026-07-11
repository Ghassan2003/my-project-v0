import { api } from './client.js';

/** Notifications: list, read, filtered, admin create, cleanup. */
export const notificationsAPI = {
  list: () => api.get('/notifications/'),
  unreadCount: () => api.get('/notifications/unread-count/'),
  markRead: (id) => api.post(`/notifications/${id}/read/`),
  markAllRead: () => api.post('/notifications/mark-all-read/'),
  // New advanced notification endpoints
  filtered: (params) => api.get('/notifications/filtered/', { params }),
  detail: (id) => api.get(`/notifications/${id}/detail/`),
  delete: (id) => api.delete(`/notifications/${id}/delete/`),
  bulkDelete: (ids) => api.post('/notifications/bulk-delete/', { ids }),
  stats: () => api.get('/notifications/stats/'),
  adminCreate: (data) => api.post('/notifications/admin/create/', data),
  cleanup: (days) => api.post('/notifications/admin/cleanup/', { days }),
};