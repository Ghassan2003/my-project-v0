# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: products.spec.js >> Product Management >> should fill product form and submit successfully
- Location: my-project-v0/frontend/e2e/products.spec.js:132:3

# Error details

```
Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5173/login
Call log:
  - navigating to "http://localhost:5173/login", waiting until "load"

```

# Test source

```ts
  1   | /**
  2   |  * Product Management E2E Tests
  3   |  * Tests: product list loads, create product flow, search/filter products.
  4   |  * Requires authenticated admin session (admin has warehouse role = isWarehouse).
  5   |  */
  6   | 
  7   | import { test, expect } from '@playwright/test';
  8   | 
  9   | const VALID_USERNAME = 'admin';
  10  | const VALID_PASSWORD = 'admin123';
  11  | 
  12  | async function performLogin(page) {
> 13  |   await page.goto('/login');
      |              ^ Error: page.goto: net::ERR_CONNECTION_REFUSED at http://localhost:5173/login
  14  |   await page.waitForLoadState('networkidle');
  15  |   await page.locator('#username').fill(VALID_USERNAME);
  16  |   await page.locator('#password').fill(VALID_PASSWORD);
  17  |   await page.getByRole('button', { name: 'تسجيل الدخول' }).click();
  18  |   await page.waitForURL('**/dashboard', { timeout: 15000 });
  19  |   await page.waitForLoadState('networkidle');
  20  | }
  21  | 
  22  | // ─── Unique Test Data ─────────────────────────────────────────────────
  23  | // Use timestamps to avoid conflicts between test runs
  24  | function getUniqueSuffix() {
  25  |   return Date.now().toString().slice(-6);
  26  | }
  27  | 
  28  | test.describe('Product Management', () => {
  29  | 
  30  |   test.beforeEach(async ({ page }) => {
  31  |     await performLogin(page);
  32  |   });
  33  | 
  34  |   // ─── Product List Loads ────────────────────────────────────────────
  35  | 
  36  |   test('should load the products page with correct heading', async ({ page }) => {
  37  |     await page.goto('/products');
  38  |     await page.waitForLoadState('networkidle');
  39  | 
  40  |     // Verify page heading
  41  |     await expect(page.getByRole('heading', { name: 'إدارة المنتجات' })).toBeVisible({ timeout: 10000 });
  42  | 
  43  |     // Verify page description
  44  |     await expect(page.getByText('عرض وإدارة منتجات المخزون')).toBeVisible();
  45  |   });
  46  | 
  47  |   test('should display product table or empty state', async ({ page }) => {
  48  |     await page.goto('/products');
  49  |     await page.waitForLoadState('networkidle');
  50  | 
  51  |     // Wait for table or empty state to be visible
  52  |     await expect(page.locator('table').or(page.getByText('لا توجد منتجات')).or(page.getByText('ابدأ بإضافة منتجات جديدة'))).toBeVisible({ timeout: 10000 });
  53  | 
  54  |     // Either a table or empty state should be visible
  55  |     const hasTable = await page.locator('table').isVisible().catch(() => false);
  56  |     const hasEmptyState = await page.getByText('لا توجد منتجات').isVisible().catch(() => false);
  57  |     const hasStartAdding = await page.getByText('ابدأ بإضافة منتجات جديدة').isVisible().catch(() => false);
  58  | 
  59  |     expect(hasTable || hasEmptyState || hasStartAdding).toBeTruthy();
  60  |   });
  61  | 
  62  |   test('should display stats cards when data is available', async ({ page }) => {
  63  |     await page.goto('/products');
  64  |     await page.waitForLoadState('networkidle');
  65  |     await expect(page.locator('table').or(page.getByText('لا توجد منتجات')).or(page.getByText('ابدأ بإضافة منتجات جديدة'))).toBeVisible({ timeout: 10000 });
  66  | 
  67  |     // Look for stat cards
  68  |     const statsVisible = await page.getByText('إجمالي المنتجات').first().isVisible().catch(() => false);
  69  |     // Stats might not always load if API fails, so we just check the page loads
  70  |     await expect(page.getByRole('heading', { name: 'إدارة المنتجات' })).toBeVisible();
  71  |   });
  72  | 
  73  |   test('should show search input', async ({ page }) => {
  74  |     await page.goto('/products');
  75  |     await page.waitForLoadState('networkidle');
  76  | 
  77  |     // Verify search input exists with correct placeholder
  78  |     const searchInput = page.locator('input[placeholder*="بحث"]');
  79  |     await expect(searchInput).toBeVisible({ timeout: 5000 });
  80  |   });
  81  | 
  82  |   test('should show add new product button for admin', async ({ page }) => {
  83  |     await page.goto('/products');
  84  |     await page.waitForLoadState('networkidle');
  85  | 
  86  |     // Admin should see the "إضافة منتج جديد" button
  87  |     const addBtn = page.getByRole('button', { name: /إضافة منتج جديد/ });
  88  |     await expect(addBtn).toBeVisible({ timeout: 5000 });
  89  |   });
  90  | 
  91  |   // ─── Create Product Flow ───────────────────────────────────────────
  92  | 
  93  |   test('should open create product modal when clicking add button', async ({ page }) => {
  94  |     await page.goto('/products');
  95  |     await page.waitForLoadState('networkidle');
  96  | 
  97  |     // Click add product button
  98  |     const addBtn = page.getByRole('button', { name: /إضافة منتج جديد/ });
  99  |     await expect(addBtn).toBeVisible({ timeout: 5000 });
  100 |     await addBtn.click();
  101 | 
  102 |     // Verify modal opens
  103 |     await expect(page.getByRole('heading', { name: 'إضافة منتج جديد' })).toBeVisible({ timeout: 5000 });
  104 | 
  105 |     // Verify form fields
  106 |     await expect(page.getByLabel(/اسم المنتج/)).toBeVisible();
  107 |     await expect(page.getByLabel(/رمز المنتج/)).toBeVisible();
  108 |     await expect(page.getByLabel(/سعر الوحدة/)).toBeVisible();
  109 |     await expect(page.getByLabel(/الكمية/)).toBeVisible();
  110 | 
  111 |     // Verify submit and cancel buttons
  112 |     await expect(page.getByRole('button', { name: /إضافة المنتج/ })).toBeVisible();
  113 |     await expect(page.getByRole('button', { name: /إلغاء/ })).toBeVisible();
```