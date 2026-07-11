/**
 * Role → default home route mapping.
 * Single source of truth — import from here everywhere.
 */
export const ROLE_HOME_MAP = {
  admin: '/dashboard',
  sales: '/orders',
  accountant: '/accounts',
  hr: '/employees',
  purchasing: '/purchases',
  project_manager: '/projects',
  warehouse: '/purchases',
};

export const ROLE_LABELS = {
  admin: 'مدير النظام',
  sales: 'موظف المبيعات',
  accountant: 'المحاسب',
  hr: 'موظف الموارد البشرية',
  purchasing: 'موظف المشتريات',
  project_manager: 'مدير المشاريع',
  warehouse: 'موظف المستودعات',
};

export const ROLE_DASHBOARD_NAMES = {
  admin: 'لوحة تحكم المدير',
  sales: 'لوحة تحكم المبيعات',
  accountant: 'لوحة تحكم المحاسبة',
  hr: 'لوحة تحكم الموارد البشرية',
  purchasing: 'لوحة تحكم المشتريات',
  project_manager: 'لوحة تحكم المشاريع',
  warehouse: 'لوحة تحكم المستودعات',
};

export const ALL_ROLES = Object.keys(ROLE_HOME_MAP);

/** Role i18n keys — used by UsersPage and PermissionsPage for translated labels. */
export const ROLE_I18N_KEYS = {
  admin: 'admin',
  warehouse: 'warehouse',
  sales: 'sales',
  accountant: 'accountant',
  hr: 'hr',
  purchasing: 'purchasing',
  project_manager: 'project_manager',
};