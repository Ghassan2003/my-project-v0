import { api } from './client.js';

/** Video instructions: CRUD, like, featured, search, stats. */
export const videosAPI = {
  list: (params) => api.get('/videos/videos/', { params }),
  get: (id) => api.get(`/videos/videos/${id}/`),
  create: (formData) => api.post('/videos/videos/', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  update: (id, formData) => api.patch(`/videos/videos/${id}/`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  delete: (id) => api.delete(`/videos/videos/${id}/`),
  like: (id) => api.post(`/videos/videos/${id}/like/`),
  featured: () => api.get('/videos/videos/featured/'),
  stats: () => api.get('/videos/videos/stats/'),
  search: (query) => api.get('/videos/search/', { params: { q: query } }),
};

/** Video categories: CRUD. */
export const videoCategoriesAPI = {
  list: () => api.get('/videos/categories/'),
  get: (id) => api.get(`/videos/categories/${id}/`),
  create: (data) => api.post('/videos/categories/', data),
  update: (id, data) => api.patch(`/videos/categories/${id}/`, data),
  delete: (id) => api.delete(`/videos/categories/${id}/`),

};

/** Video progress tracking: list, update per video. */
export const videoProgressAPI = {
  list: () => api.get('/videos/progress/'),
  update: (data) => api.post('/videos/progress/', data),
  getVideo: (videoId) => api.get(`/videos/progress/${videoId}/`),
};

/** Video comments: list, create, update, delete. */
export const videoCommentsAPI = {
  list: (videoId) => api.get(`/videos/${videoId}/comments/`),
  create: (videoId, data) => api.post(`/videos/${videoId}/comments/`, data),
  delete: (commentId) => api.delete(`/videos/comments/${commentId}/delete/`),
  get: (commentId) => api.get(`/videos/comments/${commentId}/`),
  update: (commentId, data) => api.patch(`/videos/comments/${commentId}/update/`, data),
};