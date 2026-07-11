import { api } from './client.js';

/** Departments: CRUD, tree hierarchy, restore. */
export const departmentsAPI = {
  list: (params) => api.get('/hr/departments/', { params }),
  get: (id) => api.get(`/hr/departments/${id}/`),
  create: (data) => api.post('/hr/departments/', data),
  update: (id, data) => api.patch(`/hr/departments/${id}/`, data),
  delete: (id) => api.delete(`/hr/departments/${id}/delete/`),
  restore: (id) => api.post(`/hr/departments/${id}/restore/`),
  getDepartmentTree: () => api.get('/hr/departments/tree/'),
};

/** Employees: CRUD, restore soft-deleted. */
export const employeesAPI = {
  list: (params) => api.get('/hr/employees/', { params }),
  get: (id) => api.get(`/hr/employees/${id}/`),
  create: (data) => api.post('/hr/employees/', data),
  update: (id, data) => api.patch(`/hr/employees/${id}/`, data),
  delete: (id) => api.delete(`/hr/employees/${id}/delete/`),
  restore: (id) => api.post(`/hr/employees/${id}/restore/`),
};

/** Attendance: CRUD for daily attendance records. */
export const attendanceAPI = {
  list: (params) => api.get('/hr/attendance/', { params }),
  create: (data) => api.post('/hr/attendance/create/', data),
  get: (id) => api.get(`/hr/attendance/${id}/`),
  update: (id, data) => api.patch(`/hr/attendance/${id}/update/`, data),
  delete: (id) => api.delete(`/hr/attendance/${id}/delete/`),
};

/** Leave requests: list, create, approve, delete. */
export const leavesAPI = {
  list: (params) => api.get('/hr/leaves/', { params }),
  create: (data) => api.post('/hr/leaves/create/', data),
  approve: (id, data) => api.post(`/hr/leaves/${id}/approve/`, data),
  get: (id) => api.get(`/hr/leaves/${id}/`),
  delete: (id) => api.delete(`/hr/leaves/${id}/delete/`),
};

/** HR dashboard statistics. */
export const hrAPI = {
  getStats: () => api.get('/hr/stats/'),
};

/** Leave balances: list, initialize annual balances. */
export const leaveBalancesAPI = {
  list: (params) => api.get('/hr/leave-balances/', { params }),
  initialize: (data) => api.post('/hr/leave-balances/initialize/', data),
};

/** Holiday calendar: CRUD calendars, holidays, bulk create, year view. */
export const holidayCalendarAPI = {
  list: (params) => api.get('/hr/holiday-calendars/', { params }),
  get: (id) => api.get(`/hr/holiday-calendars/${id}/`),
  create: (data) => api.post('/hr/holiday-calendars/', data),
  update: (id, data) => api.patch(`/hr/holiday-calendars/${id}/`, data),
  getHolidays: (params) => api.get('/hr/holidays/', { params }),
  getHoliday: (id) => api.get(`/hr/holidays/${id}/`),
  createHoliday: (data) => api.post('/hr/holidays/create/', data),
  bulkCreateHolidays: (data) => api.post('/hr/holidays/bulk-create/', data),
  deleteHoliday: (id) => api.delete(`/hr/holidays/${id}/delete/`),
  getYearCalendar: (params) => api.get('/hr/holidays/year-calendar/', { params }),
};

/** Employment history: list events, full employee history. */
export const employmentHistoryAPI = {
  list: (params) => api.get('/hr/employment-history/', { params }),
  create: (data) => api.post('/hr/employment-history/create/', data),
  getEmployeeFullHistory: (id) => api.get(`/hr/employees/${id}/full-history/`),
};

/** Payslips: list, generate, approve, stats. */
export const payslipsAPI = {
  list: (params) => api.get('/hr/payslips/', { params }),
  get: (id) => api.get(`/hr/payslips/${id}/`),
  generate: (data) => api.post('/hr/payslips/generate/', data),
  approve: (id, data) => api.post(`/hr/payslips/${id}/approve/`, data),
  getStats: (params) => api.get('/hr/payslips/stats/', { params }),
};

/** Performance reviews: CRUD. */
export const performanceReviewsAPI = {
  list: (params) => api.get('/hr/performance-reviews/', { params }),
  create: (data) => api.post('/hr/performance-reviews/create/', data),
  get: (id) => api.get(`/hr/performance-reviews/${id}/`),
  update: (id, data) => api.patch(`/hr/performance-reviews/${id}/`, data),
};

/** Shift definitions: CRUD. */
export const shiftsAPI = {
  list: (params) => api.get('/hr/shifts/', { params }),
  create: (data) => api.post('/hr/shifts/', data),
  get: (id) => api.get(`/hr/shifts/${id}/`),
  update: (id, data) => api.patch(`/hr/shifts/${id}/`, data),
  delete: (id) => api.delete(`/hr/shifts/${id}/`),
};

/** Employee shift assignments: list, create, update. */
export const employeeShiftsAPI = {
  list: (params) => api.get('/hr/employee-shifts/', { params }),
  create: (data) => api.post('/hr/employee-shifts/', data),
  get: (id) => api.get(`/hr/employee-shifts/${id}/`),
  update: (id, data) => api.patch(`/hr/employee-shifts/${id}/`, data),
};

/** Payroll: periods, records, advances, loans, end-of-service, export. */
export const payrollAPI = {
  getStats: (config) => api.get('/payroll/stats/', config || {}),
  getPeriods: (params) => api.get('/payroll/periods/', { params }),
  createPeriod: (data) => api.post('/payroll/periods/', data),
  updatePeriod: (id, data) => api.patch(`/payroll/periods/${id}/`, data),
  deletePeriod: (id) => api.delete(`/payroll/periods/${id}/delete/`),
  generatePayroll: (periodId) => api.post(`/payroll/periods/${periodId}/generate/`),
  closePeriod: (periodId) => api.post(`/payroll/periods/${periodId}/close/`),
  getRecords: (params) => api.get('/payroll/records/', { params }),
  updateRecord: (id, data) => api.patch(`/payroll/records/${id}/update/`, data),
  payRecord: (id) => api.post(`/payroll/records/${id}/pay/`),
  getAdvances: (params) => api.get('/payroll/advances/', { params }),
  createAdvance: (data) => api.post('/payroll/advances/', data),
  approveAdvance: (id, data) => api.post(`/payroll/advances/${id}/approve/`, data),
  getLoans: (params) => api.get('/payroll/loans/', { params }),
  createLoan: (data) => api.post('/payroll/loans/', data),
  approveLoan: (id, data) => api.post(`/payroll/loans/${id}/approve/`, data),
  listEndOfService: (params) => api.get('/payroll/end-of-service/', { params }),
  createEndOfService: (data) => api.post('/payroll/end-of-service/', data),
  export: () => api.get('/payroll/export/', { responseType: 'blob' }),
  getAdvance: (id) => api.get(`/payroll/advances/${id}/`),
  deleteAdvance: (id) => api.delete(`/payroll/advances/${id}/delete/`),
  getLoan: (id) => api.get(`/payroll/loans/${id}/`),
  deleteLoan: (id) => api.delete(`/payroll/loans/${id}/delete/`),
  getEndOfService: (id) => api.get(`/payroll/end-of-service/${id}/`),
  deleteEndOfService: (id) => api.delete(`/payroll/end-of-service/${id}/delete/`),
};

/** Recruitment: requisitions, postings, applications, interviews, offers, hire. */
export const recruitmentAPI = {
  getRequisitions: (params) => api.get('/hr/recruitment/requisitions/', { params }),
  getRequisition: (id) => api.get(`/hr/recruitment/requisitions/${id}/`),
  createRequisition: (data) => api.post('/hr/recruitment/requisitions/', data),
  getPostings: (params) => api.get('/hr/recruitment/postings/', { params }),
  getPosting: (id) => api.get(`/hr/recruitment/postings/${id}/`),
  createPosting: (data) => api.post('/hr/recruitment/postings/', data),
  getApplications: (params) => api.get('/hr/recruitment/applications/', { params }),
  getApplication: (id) => api.get(`/hr/recruitment/applications/${id}/`),
  updateApplication: (id, data) => api.patch(`/hr/recruitment/applications/${id}/`, data),
  getInterviews: (params) => api.get('/hr/recruitment/interviews/', { params }),
  createInterview: (data) => api.post('/hr/recruitment/interviews/create/', data),
  getInterview: (id) => api.get(`/hr/recruitment/interviews/${id}/`),
  updateInterview: (id, data) => api.patch(`/hr/recruitment/interviews/${id}/`, data),
  getOffers: (params) => api.get('/hr/recruitment/offers/', { params }),
  getOffer: (id) => api.get(`/hr/recruitment/offers/${id}/`),
  updateOffer: (id, data) => api.patch(`/hr/recruitment/offers/${id}/`, data),
  publishPosting: (id) => api.post(`/hr/recruitment/postings/${id}/publish/`),
  closePosting: (id) => api.post(`/hr/recruitment/postings/${id}/close/`),
  hireCandidate: (data) => api.post('/hr/recruitment/hire/', data),
};

/** Employee qualifications: education, experience, skills, languages, certifications. */
export const qualificationsAPI = {
  getEducation: (employeeId) => api.get('/hr/qualifications/education/', { params: { employee: employeeId } }),
  addEducation: (data) => api.post('/hr/qualifications/education/create/', data),
  getExperience: (employeeId) => api.get('/hr/qualifications/experience/', { params: { employee: employeeId } }),
  addExperience: (data) => api.post('/hr/qualifications/experience/create/', data),
  getSkills: (employeeId) => api.get('/hr/qualifications/skills/', { params: { employee: employeeId } }),
  addSkill: (data) => api.post('/hr/qualifications/skills/create/', data),
  getLanguages: (employeeId) => api.get('/hr/qualifications/languages/', { params: { employee: employeeId } }),
  addLanguage: (data) => api.post('/hr/qualifications/languages/create/', data),
  getCertifications: (employeeId) => api.get('/hr/qualifications/certifications/', { params: { employee: employeeId } }),
  addCertification: (data) => api.post('/hr/qualifications/certifications/create/', data),
  getDocuments: (employeeId) => api.get('/hr/documents/', { params: { employee: employeeId } }),
  uploadDocument: (data) => api.post('/hr/documents/create/', data),
  getDocumentTemplates: () => api.get('/hr/documents/templates/'),
  getDocumentTemplate: (id) => api.get(`/hr/documents/templates/${id}/`),
};

/** Training: needs, courses, sessions, enrollments, budgets. */
export const trainingAPI = {
  getNeeds: (params) => api.get('/hr/training/needs/', { params }),
  createNeed: (data) => api.post('/hr/training/needs/create/', data),
  getCourses: (params) => api.get('/hr/training/courses/', { params }),
  getCourse: (id) => api.get(`/hr/training/courses/${id}/`),
  getSessions: (params) => api.get('/hr/training/sessions/', { params }),
  createSession: (data) => api.post('/hr/training/sessions/create/', data),
  getEnrollments: (params) => api.get('/hr/training/enrollments/', { params }),
  createEnrollment: (data) => api.post('/hr/training/enrollments/create/', data),
  getBudgets: (params) => api.get('/hr/training/budgets/', { params }),
  getBudget: (params) => api.get('/hr/training/budgets/', { params }),
  getTrainingBudget: (id) => api.get(`/hr/training/budgets/${id}/`),
};

/** Employee finances: loans, advances, overtime. */
export const employeeFinancesAPI = {
  getLoans: (params) => api.get('/hr/finances/loans/', { params }),
  createLoan: (data) => api.post('/hr/finances/loans/create/', data),
  getLoan: (id) => api.get(`/hr/finances/loans/${id}/`),
  getLoanPayments: (loanId) => api.get('/hr/finances/loan-payments/', loanId ? { params: { loan: loanId } } : {}),
  getAdvances: (params) => api.get('/hr/finances/salary-advances/', { params }),
  createAdvance: (data) => api.post('/hr/finances/salary-advances/create/', data),
  getOvertime: (params) => api.get('/hr/finances/overtime/', { params }),
  createOvertime: (data) => api.post('/hr/finances/overtime/create/', data),
  approveOvertime: (id) => api.post(`/hr/finances/overtime/${id}/approve/`, { action: 'approve' }),
};

/** Benefits & discipline: insurance, disciplinary actions, grievances, offboarding. */
export const benefitsAPI = {
  getInsurancePlans: () => api.get('/hr/benefits/health-insurance/'),
  getInsurancePlan: (id) => api.get(`/hr/benefits/health-insurance/${id}/`),
  getEmployeeInsurance: (params) => api.get('/hr/benefits/employee-insurance/', { params }),
  enrollInsurance: (data) => api.post('/hr/benefits/employee-insurance/create/', data),
  getDisciplinaryActions: (params) => api.get('/hr/benefits/disciplinary/', { params }),
  createDisciplinaryAction: (data) => api.post('/hr/benefits/disciplinary/create/', data),
  getGrievances: (params) => api.get('/hr/benefits/grievances/', { params }),
  createGrievance: (data) => api.post('/hr/benefits/grievances/create/', data),
  getGrievance: (id) => api.get(`/hr/benefits/grievances/${id}/`),
  getOffboarding: (params) => api.get('/hr/benefits/offboarding/', { params }),
  createOffboarding: (data) => api.post('/hr/benefits/offboarding/create/', data),
};

/** HR reports: workforce, turnover, cost, leave, attendance, performance, org chart. */
export const hrReportsAPI = {
  getWorkforceReport: (params) => api.get('/hr/reports/workforce/', { params }),
  getTurnoverReport: (params) => api.get('/hr/reports/turnover/', { params }),
  getEmployeeCostReport: (params) => api.get('/hr/reports/employee-cost/', { params }),
  getLeaveReport: (params) => api.get('/hr/reports/leaves/', { params }),
  getAttendanceReport: (params) => api.get('/hr/reports/attendance/', { params }),
  getPerformanceReport: (params) => api.get('/hr/reports/performance/', { params }),
  getOrgChart: (params) => api.get('/hr/org-chart/', { params }),
  getOrgStats: () => api.get('/hr/org-chart/stats/'),
};