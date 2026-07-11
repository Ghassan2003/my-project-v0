import { api } from './client.js';

/** Authentication: login, 2FA, register, token refresh. */
export const authAPI = {
  login: (credentials) => api.post('/auth/login/', credentials),
  login2FA: (data) => api.post('/auth/login/2fa/', data),
  register: (userData) => api.post('/auth/register/', userData),
  registerOwner: (userData) => api.post('/auth/register-owner/', userData),
  checkRegistrationAvailability: () => api.get('/auth/register-owner/availability/'),
  refreshToken: (refresh) => api.post('/auth/refresh/', { refresh }),
  logout: (refresh) => api.post('/auth/logout/', { refresh }),
};

/** User profile: view, update, change password. */
export const profileAPI = {
  getProfile: () => api.get('/auth/profile/'),
  updateProfile: (data) => api.patch('/auth/profile/', data),
  changePassword: (data) => api.post('/auth/change-password/', data),
};

/** User management (admin only): CRUD, toggle active, reset 2FA. */
export const usersAPI = {
  list: (params) => api.get('/auth/users/', { params }),
  get: (id) => api.get(`/auth/users/${id}/`),
  create: (data) => api.post('/auth/users/create/', data),
  toggleActive: (id) => api.patch(`/auth/users/${id}/toggle-active/`),
  reset2FA: (id) => api.post(`/auth/users/${id}/reset-2fa/`),
  forceChangePassword: (id) => api.post(`/auth/users/${id}/force-change-password/`),
  update: (id, data) => api.patch(`/auth/users/${id}/update/`, data),
};

/** Two-factor authentication: setup, verify, status, disable. */
export const twoFactorAPI = {
  setup: (data) => api.post('/auth/2fa/setup/', data),
  verify: (code) => api.post('/auth/2fa/verify/', { code }),
  status: () => api.get('/auth/2fa/status/'),
  disable: (data) => api.post('/auth/2fa/disable/', data),
};

/** Role-based permissions: list, update role permissions, check. */
export const permissionsAPI = {
  list: () => api.get('/auth/permissions/'),
  allRoles: () => api.get('/auth/permissions/roles/'),
  rolePermissions: (role) => api.get(`/auth/permissions/roles/${role}/`),
  updateRole: (role, permissionIds) => api.put(`/auth/permissions/roles/${role}/update/`, { role, permission_ids: permissionIds }),
  check: (code) => api.post('/auth/permissions/check/', { code }),
  myPermissions: () => api.get('/auth/permissions/my/'),
  seed: () => api.post('/auth/permissions/seed/'),

};

/** Password policy: get/update rules, view requirements info. */
export const passwordPolicyAPI = {
  get: () => api.get('/auth/password-policy/'),
  update: (data) => api.put('/auth/password-policy/', data),
  info: () => api.get('/auth/password-policy/info/'),
};

/** Password recovery: request reset email, submit new password. */
export const forgotPasswordAPI = {
  request: (email) => api.post('/auth/forgot-password/', { email }),
  reset: (data) => api.post('/auth/reset-password/', data),
};

/** User invitations: list, create, cancel, accept by token. */
export const invitationsAPI = {
  list: (params) => api.get('/auth/invitations/', { params }),
  create: (data) => api.post('/auth/invitations/create/', data),
  cancel: (id) => api.post(`/auth/invitations/${id}/cancel/`),
  getDetails: (token) => api.get(`/auth/invitations/${token}/accept/`),
  accept: (token, data) => api.post(`/auth/invitations/${token}/accept/`, data),
};