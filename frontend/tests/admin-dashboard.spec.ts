import { test, expect, Page } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

const TEST_ACCOUNTS = {
  admin: { email: 'admin@quickcart.demo', password: 'Root@1234', role: 'ADMIN' },
};

async function login(page: Page, account: { email: string; password: string; role: string }) {
  await page.goto(`${BASE_URL}/auth/login`);
  await page.waitForLoadState('networkidle');

  await page.fill('input[type="email"]', account.email);
  await page.fill('input[type="password"]', account.password);
  await page.click('button[type="submit"]');

  let expectedPath = '/customer';
  if (account.role === 'ADMIN') expectedPath = '/admin';

  await page.waitForURL((url) => url.pathname.startsWith(expectedPath), { timeout: 15000 });
  await page.waitForLoadState('networkidle');

  return page.url();
}

async function takeSnapshot(page: Page, name: string) {
  await page.waitForTimeout(500); // Let animations settle
  await expect(page).toHaveScreenshot(`${name}.png`, {
    maxDiffPixels: 100,
    threshold: 0.2,
  });
}

test.describe('Admin Dashboard & Analytics - Visual Tests', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_ACCOUNTS.admin);
    // Wait for admin layout to fully load
    await expect(page.locator('nav[aria-label="Admin navigation"]')).toBeVisible({ timeout: 10000 });
  });

  test('Admin Dashboard - Full page snapshot', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin`);
    await page.waitForLoadState('networkidle');

    // Wait for metrics to load (skeleton loaders to disappear)
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});

    // Wait for charts to render
    await page.waitForTimeout(2000);

    await takeSnapshot(page, 'admin-dashboard-full');
  });

  test('Admin Dashboard - Metrics cards visible', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});

    // Check all 6 metric cards are visible
    await expect(page.locator('text=Total Users')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Stores')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Orders Today')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Revenue Today')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Pending Payments')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Active Passes')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-dashboard-metrics');
  });

  test('Admin Dashboard - System health banner', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin`);
    await page.waitForLoadState('networkidle');

    // Check system health banner
    await expect(page.locator('text=System Status:')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Healthy')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-dashboard-health-banner');
  });

  test('Admin Dashboard - Charts section', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2000);

    // Check revenue chart
    await expect(page.locator('text=Revenue (Last 7 Days)')).toBeVisible({ timeout: 5000 });
    // Check orders chart
    await expect(page.locator('text=Orders (Last 7 Days)')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-dashboard-charts');
  });

  test('Admin Dashboard - Recent activity section', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});

    // Check recent admin activity
    await expect(page.locator('text=Recent Admin Activity')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-dashboard-activity');
  });

  test('Admin Dashboard - Recent users table', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});

    // Check recent users table
    await expect(page.locator('text=Recent Users')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=User')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Email')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Roles')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Status')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-dashboard-users-table');
  });

  test('Admin Analytics Page - Full page snapshot', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/analytics`);
    await page.waitForLoadState('networkidle');

    // Wait for analytics data to load
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2000);

    await takeSnapshot(page, 'admin-analytics-full');
  });

  test('Admin Analytics Page - Period selector', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/analytics`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);

    // Check period selector buttons
    await expect(page.locator('button:has-text("7d")')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('button:has-text("30d")')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('button:has-text("90d")')).toBeVisible({ timeout: 5000 });

    // Click 30d and verify it's active
    await page.click('button:has-text("30d")');
    await page.waitForTimeout(1000);

    await takeSnapshot(page, 'admin-analytics-period-selector');
  });

  test('Admin Analytics Page - Summary cards', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/analytics`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);

    // Check summary cards
    await expect(page.locator('text=Total Revenue')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Total Orders')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Avg Order Value')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Success Rate')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-analytics-summary-cards');
  });

  test('Admin Analytics Page - Revenue chart', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/analytics`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2000);

    // Check revenue chart section
    await expect(page.locator('text=Revenue')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=INR')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-analytics-revenue-chart');
  });

  test('Admin Analytics Page - Orders chart', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/analytics`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2000);

    // Check orders chart section
    await expect(page.locator('text=Orders')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-analytics-orders-chart');
  });

  test('Admin Analytics Page - Payment status summary', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/analytics`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);

    // Check payment status summary
    await expect(page.locator('text=Payment Status')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-analytics-payments-summary');
  });

  test('Admin Analytics Page - Checkout passes chart', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/analytics`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);

    // Check checkout passes chart
    await expect(page.locator('text=Checkout Passes')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-analytics-passes-chart');
  });

  test('Admin Analytics Page - Recent activity table', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/analytics`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);

    // Check recent activity table
    await expect(page.locator('text=Recent Admin Activity')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Action')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Description')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Time')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-analytics-activity-table');
  });

  test('Admin Analytics Page - Export button', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/analytics`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});

    // Check export button
    await expect(page.locator('button:has-text("Export CSV")')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-analytics-export-button');
  });

  test('Admin Navigation - All sidebar links accessible', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin`);
    await page.waitForLoadState('networkidle');

    // Check all nav items are visible
    const navItems = [
      'Dashboard',
      'Analytics',
      'Users & Roles',
      'Stores',
      'Roles & Permissions',
      'Audit Logs',
      'Settings',
      'System Health',
    ];

    for (const item of navItems) {
      await expect(page.locator(`text=${item}`).first()).toBeVisible({ timeout: 5000 });
    }

    await takeSnapshot(page, 'admin-navigation-sidebar');
  });

  test('Admin Users Page - Loads correctly', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/users`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});

    await expect(page.locator('text=Users')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Email')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Roles')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-users-page');
  });

  test('Admin Stores Page - Loads correctly', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/stores`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});

    await expect(page.locator('text=Stores')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-stores-page');
  });

  test('Admin Roles Page - Loads correctly', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/roles`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});

    await expect(page.locator('text=Roles')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-roles-page');
  });

  test('Admin Audit Logs Page - Loads correctly', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/audit-logs`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});

    await expect(page.locator('text=Audit Logs')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-audit-logs-page');
  });

  test('Admin Settings Page - Loads correctly', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/settings`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});

    await expect(page.locator('text=Settings')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-settings-page');
  });

  test('Admin Health Page - Loads correctly', async ({ page }) => {
    await page.goto(`${BASE_URL}/admin/health`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});

    await expect(page.locator('text=System Health')).toBeVisible({ timeout: 5000 });

    await takeSnapshot(page, 'admin-health-page');
  });
});

test.describe('Admin Dashboard - Responsive Design', () => {
  test('Admin Dashboard on mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await login(page, TEST_ACCOUNTS.admin);

    await page.goto(`${BASE_URL}/admin`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);

    // Check mobile layout works
    await expect(page.locator('text=Total Users')).toBeVisible({ timeout: 5000 });

    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    expect(bodyWidth).toBeLessThanOrEqual(375);

    await takeSnapshot(page, 'admin-dashboard-mobile');
  });

  test('Admin Dashboard on tablet viewport', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await login(page, TEST_ACCOUNTS.admin);

    await page.goto(`${BASE_URL}/admin`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);

    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    expect(bodyWidth).toBeLessThanOrEqual(768);

    await takeSnapshot(page, 'admin-dashboard-tablet');
  });

  test('Admin Dashboard on desktop viewport', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await login(page, TEST_ACCOUNTS.admin);

    await page.goto(`${BASE_URL}/admin`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);

    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    expect(bodyWidth).toBeLessThanOrEqual(1920);

    await takeSnapshot(page, 'admin-dashboard-desktop');
  });

  test('Admin Analytics on mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await login(page, TEST_ACCOUNTS.admin);

    await page.goto(`${BASE_URL}/admin/analytics`);
    await page.waitForLoadState('networkidle');
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);

    await expect(page.locator('text=Total Revenue')).toBeVisible({ timeout: 5000 });

    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    expect(bodyWidth).toBeLessThanOrEqual(375);

    await takeSnapshot(page, 'admin-analytics-mobile');
  });
});

test.describe('Admin Dashboard - Console & Network Errors', () => {
  test('No critical console errors on admin pages', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', err => errors.push(err.message));

    await login(page, TEST_ACCOUNTS.admin);

    const pages = ['/admin', '/admin/analytics', '/admin/users', '/admin/stores', '/admin/roles', '/admin/audit-logs', '/admin/settings', '/admin/health'];

    for (const p of pages) {
      await page.goto(`${BASE_URL}${p}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500);
    }

    const criticalErrors = errors.filter(e =>
      !e.includes('favicon') &&
      !e.includes('manifest') &&
      !e.includes('Failed to load resource') &&
      !e.includes('websocket')
    );

    console.log('Admin console errors found:', criticalErrors.length);
    criticalErrors.forEach(e => console.log('  -', e));

    expect(criticalErrors.length).toBe(0);
  });

  test('No failed API requests on admin pages', async ({ page }) => {
    const failedRequests: { url: string; status: number }[] = [];

    page.on('response', response => {
      if (response.status() >= 400 && response.url().includes('/api/')) {
        failedRequests.push({ url: response.url(), status: response.status() });
      }
    });

    await login(page, TEST_ACCOUNTS.admin);

    const pages = ['/admin', '/admin/analytics', '/admin/users', '/admin/stores', '/admin/roles', '/admin/audit-logs', '/admin/settings', '/admin/health'];

    for (const p of pages) {
      await page.goto(`${BASE_URL}${p}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500);
    }

    const unexpectedFailures = failedRequests.filter(r =>
      !r.url.includes('/auth/refresh') &&
      r.status !== 401 &&
      r.status !== 404
    );

    console.log('Admin failed API requests:', unexpectedFailures.length);
    unexpectedFailures.forEach(r => console.log(`  - ${r.status} ${r.url}`));

    expect(unexpectedFailures.length).toBe(0);
  });
});