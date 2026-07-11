import { api } from './client.js';

/** CRM: contacts, leads, campaigns, tickets, quotations, SLA, commissions. */
export const crmAPI = {
  getStats: () => api.get('/crm/stats/'),
  getContacts: (params) => api.get('/crm/contacts/', { params }),
  getContact: (id) => api.get(`/crm/contacts/${id}/`),
  createContact: (data) => api.post('/crm/contacts/', data),
  getLeads: (params) => api.get('/crm/leads/', { params }),
  getLead: (id) => api.get(`/crm/leads/${id}/`),
  createLead: (data) => api.post('/crm/leads/', data),
  changeLeadStatus: (id, data) => api.post(`/crm/leads/${id}/change-status/`, data),
  getLeadActivities: (leadId) => api.get(`/crm/leads/${leadId}/activities/`),
  completeLeadActivity: (id) => api.post(`/crm/leads/activities/${id}/complete/`),
  getSegments: (params) => api.get('/crm/segments/', { params }),
  getSegment: (id) => api.get(`/crm/segments/${id}/`),
  getCampaigns: (params) => api.get('/crm/campaigns/', { params }),
  getCampaign: (id) => api.get(`/crm/campaigns/${id}/`),
  createCampaign: (data) => api.post('/crm/campaigns/', data),
  changeCampaignStatus: (id, data) => api.post(`/crm/campaigns/${id}/change-status/`, data),
  getCampaignActivities: (campaignId) => api.get(`/crm/campaigns/${campaignId}/activities/`),
  export: () => api.get('/crm/export/', { responseType: 'blob' }),
  // New CRM APIs
  convertLead: (id) => api.post(`/crm/leads/${id}/convert/`),
  getPipelineFunnel: () => api.get('/crm/pipeline/funnel/'),
  getSalesForecast: (params) => api.get('/crm/sales-forecast/', { params }),
  // Companies (Accounts) APIs
  getCompanies: (params) => api.get('/crm/companies/', { params }),
  getCompany: (id) => api.get(`/crm/companies/${id}/`),
  createCompany: (data) => api.post('/crm/companies/', data),
  updateCompany: (id, data) => api.patch(`/crm/companies/${id}/`, data),
  deleteCompany: (id) => api.delete(`/crm/companies/${id}/`),
  getCompanyContacts: (id, params) => api.get(`/crm/companies/${id}/contacts/`, { params }),
  getCompanyStats: (id) => api.get(`/crm/companies/${id}/stats/`),
  // Lead Detail with Activities
  getLeadDetail: (id) => api.get(`/crm/leads/${id}/detail/`),
  // Sales Stage Analytics
  getSalesStageAnalytics: (params) => api.get('/crm/sales-stage-analytics/', { params }),

  // SLA Policies
  slaPolicies: () => api.get('/crm/sla-policies/'),
  getSLAPolicy: (id) => api.get(`/crm/sla-policies/${id}/`),
  createSLAPolicy: (data) => api.post('/crm/sla-policies/', data),
  updateSLAPolicy: (id, data) => api.patch(`/crm/sla-policies/${id}/`, data),
  deleteSLAPolicy: (id) => api.delete(`/crm/sla-policies/${id}/delete/`),

  // Tickets
  tickets: (params) => api.get('/crm/tickets/', { params }),
  createTicket: (data) => api.post('/crm/tickets/', data),
  updateTicket: (id, data) => api.patch(`/crm/tickets/${id}/`, data),
  deleteTicket: (id) => api.delete(`/crm/tickets/${id}/delete/`),
  assignTicket: (id, data) => api.post(`/crm/tickets/${id}/assign/`, data),
  resolveTicket: (id, data) => api.post(`/crm/tickets/${id}/resolve/`, data),
  ticketStats: () => api.get('/crm/ticket-stats/'),
  ticketComments: (ticketId) => api.get(`/crm/tickets/${ticketId}/comments/`),
  createTicketComment: (ticketId, data) => api.post(`/crm/tickets/${ticketId}/comments/`, data),

  // Quotations
  quotations: (params) => api.get('/crm/quotations/', { params }),
  getQuotation: (id) => api.get(`/crm/quotations/${id}/`),
  createQuotation: (data) => api.post('/crm/quotations/', data),
  updateQuotation: (id, data) => api.patch(`/crm/quotations/${id}/`, data),
  deleteQuotation: (id) => api.delete(`/crm/quotations/${id}/delete/`),
  convertQuotation: (id) => api.post(`/crm/quotations/${id}/convert/`),

  // Lead Scoring
  getLeadScore: (id) => api.get(`/crm/leads/${id}/score/`),
  recalculateLeadScores: () => api.post('/crm/leads/scoring/recalculate/'),

  // Top Sales Reps Analytics
  getTopReps: () => api.get('/crm/top-reps/'),
  // Lead Source Distribution
  getLeadSources: () => api.get('/crm/lead-sources/'),

  // Commissions
  commissions: (params) => api.get('/crm/commissions/', { params }),
  getCommission: (id) => api.get(`/crm/commissions/${id}/`),
  createCommission: (data) => api.post('/crm/commissions/', data),
  updateCommission: (id, data) => api.patch(`/crm/commissions/${id}/`, data),
  deleteCommission: (id) => api.delete(`/crm/commissions/${id}/delete/`),
  commissionStats: (params) => api.get('/crm/commission-stats/', { params }),
};