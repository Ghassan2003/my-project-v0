# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: dashboard.spec.js >> Dashboard >> should display chart sections
- Location: my-project-v0/frontend/e2e/dashboard.spec.js:62:3

# Error details

```
Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5173/login
Call log:
  - navigating to "http://localhost:5173/login", waiting until "load"

```

# Test source

```ts
  1   | /**
  2   |  * Dashboard E2E Tests
  3   |  * Tests: dashboard loads, stats visible, navigation items, mobile bottom nav.
  4   |  * Requires authenticated admin session.
  5   |  */
  6   | 
  7   | import { test, expect } from '@playwright/test';
  8   | 
  9   | // ─── Authenticated Project Config ─────────────────────────────────────
  10  | // These tests require authentication. We login at the start of each test.
  11  | 
  12  | const VALID_USERNAME = 'admin';
  13  | const VALID_PASSWORD = 'admin123';
  14  | 
  15  | async function performLogin(page) {
> 16  |   await page.goto('/login');
      |              ^ Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5173/login
  17  |   await page.waitForLoadState('networkidle');
  18  |   await page.locator('#username').fill(VALID_USERNAME);
  19  |   await page.locator('#password').fill(VALID_PASSWORD);
  20  |   await page.getByRole('button', { name: 'تسجيل الدخول' }).click();
  21  |   await page.waitForURL('**/dashboard', { timeout: 15000 });
  22  |   await page.waitForLoadState('networkidle');
  23  | }
  24  | 
  25  | test.describe('Dashboard', () => {
  26  | 
  27  |   test.beforeEach(async ({ page }) => {
  28  |     await performLogin(page);
  29  |     // Verify we landed on dashboard
  30  |     await expect(page.getByRole('heading', { name: 'لوحة التحكم' })).toBeVisible({ timeout: 10000 });
  31  |   });
  32  | 
  33  |   // ─── Dashboard Loads ────────────────────────────────────────────────
  34  | 
  35  |   test('should load the dashboard with correct heading and subtitle', async ({ page }) => {
  36  |     // Verify main heading
  37  |     await expect(page.getByRole('heading', { name: 'لوحة التحكم' })).toBeVisible();
  38  | 
  39  |     // Verify subtitle
  40  |     await expect(page.getByText('نظرة عامة شاملة')).toBeVisible();
  41  |   });
  42  | 
  43  |   test('should display KPI stat cards for admin', async ({ page }) => {
  44  |     // Wait for dashboard data to load (API calls to settle)
  45  |     await page.waitForLoadState('networkidle');
  46  | 
  47  |     // The dashboard shows multiple stat cards. Look for expected Arabic labels:
  48  |     const expectedLabels = [
  49  |       'إجمالي المنتجات',
  50  |       'أوامر البيع',
  51  |       'صافي الربح',
  52  |       'عدد الموظفين',
  53  |     ];
  54  | 
  55  |     for (const label of expectedLabels) {
  56  |       // At least one stat card should contain this label
  57  |       const card = page.getByText(label).first();
  58  |       await expect(card).toBeVisible({ timeout: 10000 });
  59  |     }
  60  |   });
  61  | 
  62  |   test('should display chart sections', async ({ page }) => {
  63  |     await page.waitForLoadState('networkidle');
  64  | 
  65  |     // Verify at least one chart heading is visible
  66  |     const chartHeadings = [
  67  |       'المبيعات الشهرية',
  68  |       'توزيع الإيرادات والمصروفات',
  69  |       'توزيع حالات أوامر البيع',
  70  |     ];
  71  | 
  72  |     // At least the monthly sales chart should be visible
  73  |     const monthlySales = page.getByText('المبيعات الشهرية');
  74  |     await expect(monthlySales).toBeVisible({ timeout: 10000 });
  75  |   });
  76  | 
  77  |   test('should display quick access section', async ({ page }) => {
  78  |     await page.waitForLoadState('networkidle');
  79  | 
  80  |     // Verify quick access heading
  81  |     await expect(page.getByText('وصول سريع')).toBeVisible({ timeout: 10000 });
  82  | 
  83  |     // Verify some quick action buttons exist
  84  |     // Quick actions include products, orders, customers, etc.
  85  |     const quickActions = page.getByText('وصول سريع').first().locator('..');
  86  |     await expect(quickActions.locator('button').first()).toBeVisible();
  87  |   });
  88  | 
  89  |   test('should display recent orders section or empty state', async ({ page }) => {
  90  |     await page.waitForLoadState('networkidle');
  91  | 
  92  |     // Either "آخر الأوامر" heading should be visible
  93  |     const recentOrders = page.getByText('آخر الأوامر');
  94  |     const noRecentOrders = page.getByText('لا توجد أوامر حديثة');
  95  | 
  96  |     const hasRecent = await recentOrders.isVisible().catch(() => false);
  97  |     const hasEmpty = await noRecentOrders.isVisible().catch(() => false);
  98  | 
  99  |     expect(hasRecent || hasEmpty).toBeTruthy();
  100 |   });
  101 | 
  102 |   // ─── System Status Footer ───────────────────────────────────────────
  103 | 
  104 |   test('should show system status in footer', async ({ page }) => {
  105 |     await page.waitForLoadState('networkidle');
  106 | 
  107 |     // Look for "النظام يعمل" (System is online) indicator
  108 |     const systemOnline = page.getByText('النظام يعمل');
  109 |     await expect(systemOnline).toBeVisible({ timeout: 10000 });
  110 | 
  111 |     // Verify version info
  112 |     await expect(page.getByText('v5.0')).toBeVisible();
  113 |   });
  114 | 
  115 |   // ─── Sidebar Navigation Items ───────────────────────────────────────
  116 | 
```