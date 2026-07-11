/**
 * API barrel file — re-exports all API modules for backward compatibility.
 * All existing imports like `import { dashboardAPI } from '../api'` continue to work.
 */

export { api } from './client.js';
export { default } from './client.js';
export * from './auth.js';
export * from './sales.js';
export * from './products.js';
export * from './accounting.js';
export * from './payments.js';
export * from './hr.js';
export * from './purchases.js';
export * from './projects.js';
export * from './notifications.js';
export * from './reports.js';
export * from './system.js';
export * from './crm.js';
export * from './pos.js';
export * from './documents.js';
export * from './tenders.js';
export * from './importExport.js';
export * from './equipMaint.js';
export * from './startupFinance.js';
export * from './videos.js';