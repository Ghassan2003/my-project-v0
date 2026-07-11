import { api } from './client.js';

/** Tenders: CRUD, publish, documents, bids, evaluations, awards, export. */
export const tendersAPI = {
  getStats: () => api.get('/tenders/stats/'),
  create: (data) => api.post('/tenders/', data),
  getTenders: (params) => api.get('/tenders/', { params }),
  getTender: (id) => api.get(`/tenders/${id}/`),
  deleteTender: (id) => api.delete(`/tenders/${id}/delete/`),
  publishTender: (id) => api.post(`/tenders/${id}/publish/`),
  getDocuments: (params) => api.get('/tenders/documents/', { params }),
  getDocument: (id) => api.get(`/tenders/documents/${id}/`),
  getBids: (params) => api.get('/tenders/bids/', { params }),
  getBid: (id) => api.get(`/tenders/bids/${id}/`),
  disqualifyBid: (id) => api.post(`/tenders/bids/${id}/disqualify/`),
  getEvaluations: (params) => api.get('/tenders/evaluations/', { params }),
  getEvaluation: (id) => api.get(`/tenders/evaluations/${id}/`),
  getAwards: (params) => api.get('/tenders/awards/', { params }),
  createAward: (data) => api.post('/tenders/awards/create/', data),
  getAward: (id) => api.get(`/tenders/awards/${id}/`),
  approveAward: (id) => api.post(`/tenders/awards/${id}/approve/`),
  export: () => api.get('/tenders/export/', { responseType: 'blob' }),
};