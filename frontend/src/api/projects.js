import { api } from './client.js';

/** Projects: CRUD, stats, Gantt data, EVM metrics. */
export const projectsAPI = {
  list: (params) => api.get('/projects/', { params }),
  get: (id) => api.get(`/projects/${id}/`),
  create: (data) => api.post('/projects/', data),
  update: (id, data) => api.patch(`/projects/${id}/`, data),
  delete: (id) => api.delete(`/projects/${id}/delete/`),
  getStats: () => api.get('/projects/stats/'),
  getGanttData: (params) => api.get('/projects/gantt-data/', { params }),
  getProjectEVM: (id) => api.get(`/projects/${id}/evm/`),
  getAllEVM: () => api.get('/projects/evm/'),
};

/** Project tasks: CRUD, comments. */
export const projectTasksAPI = {
  list: (params) => api.get('/projects/tasks/', { params }),
  get: (id) => api.get(`/projects/tasks/${id}/`),
  create: (data) => api.post('/projects/tasks/', data),
  update: (id, data) => api.patch(`/projects/tasks/${id}/`, data),
  delete: (id) => api.delete(`/projects/tasks/${id}/delete/`),
  comments: (taskId) => api.get(`/projects/tasks/${taskId}/comments/`),
  addComment: (taskId, data) => api.post(`/projects/tasks/${taskId}/comments/`, data),
  getComment: (id) => api.get(`/projects/comments/${id}/`),
  updateComment: (id, data) => api.patch(`/projects/comments/${id}/update/`, data),
  deleteComment: (id) => api.delete(`/projects/comments/${id}/delete/`),
};

/** Project expenses: CRUD. */
export const projectExpensesAPI = {
  list: (params) => api.get('/projects/expenses/', { params }),
  create: (data) => api.post('/projects/expenses/', data),
  delete: (id) => api.delete(`/projects/expenses/${id}/delete/`),
  get: (id) => api.get(`/projects/expenses/${id}/`),
  update: (id, data) => api.patch(`/projects/expenses/${id}/update/`, data),
};

/** Project phases: CRUD. */
export const projectPhasesAPI = {
  list: () => api.get('/projects/phases/'),
  create: (data) => api.post('/projects/phases/', data),
  update: (id, data) => api.patch(`/projects/phases/${id}/`, data),
  delete: (id) => api.delete(`/projects/phases/${id}/delete/`),
};

/** Project milestones: CRUD. */
export const projectMilestonesAPI = {
  list: () => api.get('/projects/milestones/'),
  create: (data) => api.post('/projects/milestones/', data),
  update: (id, data) => api.patch(`/projects/milestones/${id}/`, data),
  delete: (id) => api.delete(`/projects/milestones/${id}/delete/`),
};

/** Project budget items: CRUD, stats. */
export const projectBudgetAPI = {
  items: (projectId) => api.get('/projects/budget-items/', { params: { project: projectId } }),
  createItem: (data) => api.post('/projects/budget-items/', data),
  updateItem: (id, data) => api.patch(`/projects/budget-items/${id}/`, data),
  deleteItem: (id) => api.delete(`/projects/budget-items/${id}/delete/`),
  stats: (projectId) => api.get('/projects/budget-stats/', { params: { project_id: projectId } }),
};

/** Project risks: CRUD, risk matrix. */
export const projectRisksAPI = {
  list: (projectId) => api.get('/projects/risks/', { params: { project: projectId } }),
  create: (data) => api.post('/projects/risks/', data),
  update: (id, data) => api.patch(`/projects/risks/${id}/`, data),
  delete: (id) => api.delete(`/projects/risks/${id}/delete/`),
  riskMatrix: (projectId) => api.get('/projects/risk-matrix/', { params: { project_id: projectId } }),
};

/** Project time entries: CRUD, reports. */
export const projectTimeAPI = {
  entries: (projectId) => api.get('/projects/time-entries/', { params: { project: projectId } }),
  getEntry: (id) => api.get(`/projects/time-entries/${id}/`),
  createEntry: (data) => api.post('/projects/time-entries/', data),
  deleteEntry: (id) => api.delete(`/projects/time-entries/${id}/delete/`),
  report: (projectId) => api.get('/projects/time-report/', { params: { project_id: projectId } }),
};

/** Project contracts: CRUD. */
export const projectContractsAPI = {
  list: () => api.get('/projects/contracts/'),
  get: (id) => api.get(`/projects/contracts/${id}/`),
  create: (data) => api.post('/projects/contracts/', data),
  update: (id, data) => api.patch(`/projects/contracts/${id}/`, data),
  delete: (id) => api.delete(`/projects/contracts/${id}/delete/`),
};

/** Project documents: list, upload, delete. */
export const projectDocumentsAPI = {
  list: (projectId) => api.get('/projects/documents/', { params: { project: projectId } }),
  get: (id) => api.get(`/projects/documents/${id}/`),
  create: (data) => api.post('/projects/documents/', data, { headers: { 'Content-Type': 'multipart/form-data' } }),
  delete: (id) => api.delete(`/projects/documents/${id}/delete/`),
};