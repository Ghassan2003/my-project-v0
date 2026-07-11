import { api } from './client.js';

/** Equipment maintenance: equipment, schedules, work orders, parts, inspections. */
export const equipMaintAPI = {
  getStats: () => api.get('/equip-maint/stats/'),
  getEquipment: (params) => api.get('/equip-maint/equipment/', { params }),
  createEquipment: (data) => api.post('/equip-maint/equipment/create/', data),
  getEquipmentDetail: (id) => api.get(`/equip-maint/equipment/${id}/`),
  getSchedules: (params) => api.get('/equip-maint/schedules/', { params }),
  getSchedule: (id) => api.get(`/equip-maint/schedules/${id}/`),
  createSchedule: (data) => api.post('/equip-maint/schedules/', data),
  getWorkOrders: (params) => api.get('/equip-maint/work-orders/', { params }),
  createWorkOrder: (data) => api.post('/equip-maint/work-orders/create/', data),
  getWorkOrder: (id) => api.get(`/equip-maint/work-orders/${id}/`),
  approveWorkOrder: (id) => api.post(`/equip-maint/work-orders/${id}/approve/`),
  startWorkOrder: (id) => api.post(`/equip-maint/work-orders/${id}/start/`),
  completeWorkOrder: (id) => api.post(`/equip-maint/work-orders/${id}/complete/`),
  getParts: (params) => api.get('/equip-maint/parts/', { params }),
  getPart: (id) => api.get(`/equip-maint/parts/${id}/`),
  getInspections: (params) => api.get('/equip-maint/inspections/', { params }),
  createInspection: (data) => api.post('/equip-maint/inspections/create/', data),
  export: () => api.get('/equip-maint/export/', { responseType: 'blob' }),
};