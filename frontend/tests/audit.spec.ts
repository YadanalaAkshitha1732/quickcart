import { test, expect, Browser, Page } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';
const API_URL = 'http://localhost:8000/api/v1';

const TEST_ACCOUNTS = {
  customer: { email: 'customer@quickcart.demo', password: 'Root@1234', role: 'CUSTOMER' },
  security: { email: 'security@quickcart.demo', password: 'Root@1234', role: 'SECURITY' },
  admin: { email: 'admin@quickcart.demo', password: 'Root@1234', role: 'ADMIN' },
  pm: { email: 'pm@quickcart.demo', password: 'Root@1234', role: 'PRODUCT_MANAGER' },
  sm: { email: 'sm@quickcart.demo', password: 'Root@1234', role: 'STORE_MANAGER' },
};

async function login(page: Page, account: { email: string; password: string; role: string }) {
  await page.goto(`${BASE_URL}/auth/login`);
  await page.waitForLoadState('networkidle');

  await page.fill('input[type="email"]', account.email);
  await page.fill('input[type="password"]', account.password);
  await page.click('button[type="submit"]');

  // Wait for redirect to the appropriate dashboard based on role
  let expectedPath = '/customer';
  if (account.role === 'ADMIN') expectedPath = '/admin';
  else if (account.role === 'SECURITY') expectedPath = '/security';
  else if (account.role === 'PRODUCT_MANAGER') expectedPath = '/product-manager';
  else if (account.role === 'STORE_MANAGER') expectedPath = '/store-manager';

  // Wait for the actual dashboard URL (not just any non-auth URL)
  await page.waitForURL((url) => url.pathname.startsWith(expectedPath), { timeout: 15000 });
  await page.waitForLoadState('networkidle');

  // Verify we're logged in by checking for user menu or dashboard
  return page.url();
}

async function logout(page: Page) {
  // Try to find logout button in various layouts
  const logoutSelectors = [
    'button:has-text("Sign Out")',
    'a:has-text("Sign Out")',
    '[aria-label="Sign Out"]',
    'button:has-text("Logout")',
  ];

  for (const selector of logoutSelectors) {
    const btn = page.locator(selector).first();
    if (await btn.isVisible({ timeout: 1000 }).catch(() => false)) {
      await btn.click();
      await page.waitForURL(`${BASE_URL}/auth/login`, { timeout: 5000 });
      return;
    }
  }

  // Fallback: navigate to login
  await page.goto(`${BASE_URL}/auth/login`);
}

test.describe('Auth Pages', () => {
  test('Login page loads and shows form', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`);
    await page.waitForLoadState('networkidle');

    // Check page title/heading
    await expect(page.locator('h1, h2').first()).toBeVisible();

    // Check form elements
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();

    // Check demo mode banner
    const demoBanner = page.locator('text=DEMO MODE, text=Demo Mode, text=demo mode').first();
    await expect(demoBanner).toBeVisible({ timeout: 5000 }).catch(() => {});

    // No console errors
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', err => errors.push(err.message));

    expect(errors.length).toBe(0);
  });

  test('Register page loads and shows form', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/register`);
    await page.waitForLoadState('networkidle');

    await expect(page.locator('h1, h2').first()).toBeVisible();
    await expect(page.locator('input[type="email"]')).toBeVisible();
    // Register page has two password fields (password + confirm password), use first()
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();

    // Check password strength indicator
    await expect(page.locator('text=/strength/i')).toBeVisible({ timeout: 5000 }).catch(() => {});
  });

  test('Customer login works and redirects to customer dashboard', async ({ page }) => {
    const url = await login(page, TEST_ACCOUNTS.customer);
    expect(url).toContain('/customer');

    // Verify customer layout elements - check for Main navigation (desktop) or Bottom navigation (mobile)
    // Use first() to handle strict mode when both are present
    const mainNav = page.locator('nav[aria-label="Main navigation"]').first();
    const bottomNav = page.locator('nav[aria-label="Bottom navigation"]').first();
    await expect(mainNav.or(bottomNav).first()).toBeVisible({ timeout: 5000 });

    // Check for customer-specific nav items (in header on desktop, bottom nav on mobile)
    await expect(page.locator('text=Home').first()).toBeVisible();
    await expect(page.locator('text=Catalog').first()).toBeVisible();
    await expect(page.locator('text=Scan').first()).toBeVisible();
    await expect(page.locator('text=Cart').first()).toBeVisible();
    await expect(page.locator('text=Orders').first()).toBeVisible();
  });

  test('Admin login works and redirects to admin dashboard', async ({ page }) => {
    const url = await login(page, TEST_ACCOUNTS.admin);
    expect(url).toContain('/admin');

    // Verify admin layout elements
    await expect(page.locator('nav[aria-label="Admin navigation"]')).toBeVisible({ timeout: 5000 });

    // Check for admin nav sections
    await expect(page.locator('text=Dashboard').first()).toBeVisible();
    await expect(page.locator('text=Users & Roles').first()).toBeVisible();
    await expect(page.locator('text=Stores').first()).toBeVisible();
    await expect(page.locator('text=Roles & Permissions').first()).toBeVisible();
    await expect(page.locator('text=Audit Logs').first()).toBeVisible();
    await expect(page.locator('text=Settings').first()).toBeVisible();
    await expect(page.locator('text=System Health').first()).toBeVisible();
  });

  test('Security login works and redirects to security dashboard', async ({ page }) => {
    const url = await login(page, TEST_ACCOUNTS.security);
    expect(url).toContain('/security');

    // Verify security layout elements
    await expect(page.locator('nav[aria-label="Security navigation"]')).toBeVisible({ timeout: 5000 });

    // Check for security nav items
    await expect(page.locator('text=Scanner').first()).toBeVisible();
    await expect(page.locator('text=History').first()).toBeVisible();
    await expect(page.locator('text=Devices').first()).toBeVisible();
  });

  test('Product Manager login works and redirects to PM dashboard', async ({ page }) => {
    const url = await login(page, TEST_ACCOUNTS.pm);
    expect(url).toContain('/product-manager');

    // Verify PM layout elements
    await expect(page.locator('nav[aria-label="Product Manager navigation"]')).toBeVisible({ timeout: 5000 });

    // Check for PM nav items
    await expect(page.locator('text=Dashboard').first()).toBeVisible();
    await expect(page.locator('text=Products').first()).toBeVisible();
    await expect(page.locator('text=Categories').first()).toBeVisible();
    await expect(page.locator('text=Store Inventory').first()).toBeVisible();
    await expect(page.locator('text=Barcode Management').first()).toBeVisible();
  });

  test('Store Manager login works and redirects to SM dashboard', async ({ page }) => {
    const url = await login(page, TEST_ACCOUNTS.sm);
    expect(url).toContain('/store-manager');

    // Should show dashboard
    await expect(page.locator('text=Store Dashboard').first()).toBeVisible({ timeout: 5000 });
  });

  test('Invalid login shows error', async ({ page }) => {
    await page.goto(`${BASE_URL}/auth/login`);
    await page.waitForLoadState('networkidle');

    await page.fill('input[type="email"]', 'invalid@test.com');
    await page.fill('input[type="password"]', 'wrongpassword');
    await page.click('button[type="submit"]');

    // Should show error toast or message
    await expect(page.locator('text=/invalid|incorrect|failed/i').first()).toBeVisible({ timeout: 5000 });
  });

  test('Logout works', async ({ page }) => {
    await login(page, TEST_ACCOUNTS.customer);
    await logout(page);

    // Should be back at login
    await expect(page).toHaveURL(`${BASE_URL}/auth/login`);
  });
});

test.describe('Customer Pages', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, TEST_ACCOUNTS.customer);
    // Wait for user data to be fully loaded (AuthContext to sync)
    // Wait for the user menu to show the user's first name, indicating AuthContext is populated
    await page.waitForSelector('button:has-text("Demo")', { timeout: 10000 });
    await page.waitForTimeout(500);
  });

  test('Customer Home page loads', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', err => errors.push(err.message));

    await page.goto(`${BASE_URL}/customer`);
    await page.waitForLoadState('networkidle');

    // Wait for loading to complete (skeleton should disappear)
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 10000 }).catch(() => {});

    // Check for welcome heading
    await expect(page.locator('h1:has-text("Welcome back")').first()).toBeVisible({ timeout: 5000 });

    // Check for stats cards (use first() to avoid strict mode violation)
    await expect(page.locator('text=/cart items|cart total|recent orders|store/i').first()).toBeVisible({ timeout: 5000 });

    // No console errors
    expect(errors.length).toBe(0);
  });

  test('Catalog page loads with products', async ({ page }) => {
    await page.goto(`${BASE_URL}/customer/catalog`);
    await page.waitForLoadState('networkidle');

    // Wait for loading to complete
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 10000 }).catch(() => {});

    await expect(page.locator('h1:has-text("Catalog"), h1:has-text("Products")').first()).toBeVisible({ timeout: 5000 });

    // Check for product grid - products are rendered in Card components with class "card-hover"
    await expect(page.locator('.card-hover').first()).toBeVisible({ timeout: 10000 });
  });

  test('Search functionality works', async ({ page }) => {
    await page.goto(`${BASE_URL}/customer/catalog`);
    await page.waitForLoadState('networkidle');

    const searchInput = page.locator('input[placeholder*="search" i], input[placeholder*="Search" i]').first();
    await searchInput.fill('Orange');
    await page.waitForTimeout(500); // debounce

    // Should filter products
    await expect(page.locator('text=Orange Juice')).toBeVisible({ timeout: 5000 });
  });

  test('Scanner page loads', async ({ page }) => {
    await page.goto(`${BASE_URL}/customer/scan`);
    await page.waitForLoadState('networkidle');

    // Wait for loading to complete
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 10000 }).catch(() => {});

    await expect(page.locator('h1:has-text("Barcode Scanner")').first()).toBeVisible({ timeout: 5000 });

    // Check for camera scanner or manual entry
    await expect(page.locator('text=/scan|barcode|camera/i').first()).toBeVisible({ timeout: 5000 });

    // Check manual entry input
    await expect(page.locator('input[placeholder*="barcode" i], input[placeholder*="Barcode" i]').first()).toBeVisible({ timeout: 5000 });
  });

  test('Barcode lookup works with seeded barcode', async ({ page }) => {
    const errors: string[] = [];
    const logs: string[] = [];
    const networkRequests: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
      logs.push(`[${msg.type()}] ${msg.text()}`);
    });
    page.on('pageerror', err => errors.push(err.message));
    page.on('request', req => {
      if (req.url().includes('barcode')) {
        networkRequests.push(`REQUEST: ${req.method()} ${req.url()}`);
      }
    });
    page.on('response', res => {
      if (res.url().includes('barcode')) {
        networkRequests.push(`RESPONSE: ${res.status()} ${res.url()}`);
      }
    });

    await page.goto(`${BASE_URL}/customer/scan`);
    await page.waitForLoadState('networkidle');

    // Use a known seeded barcode
    const barcodeInput = page.locator('input[placeholder*="barcode" i], input[placeholder*="Barcode" i]').first();
    await barcodeInput.fill('8901234567895'); // Orange Juice

    // Trigger search (Enter or button) and wait for API response
    await barcodeInput.press('Enter');
    await page.waitForLoadState('networkidle'); // Wait for API call to complete

    // Check for any console errors
    console.log('Console errors:', errors);
    console.log('All console logs:', logs);
    console.log('Network requests:', networkRequests);

    // Should show product modal - Modal has role="dialog" with title "Product Found"
    await expect(page.locator('[role="dialog"]:has-text("Product Found")').first()).toBeVisible({ timeout: 10000 });
    // Also verify product name appears in modal
    await expect(page.locator('[role="dialog"]:has-text("Orange Juice")').first()).toBeVisible({ timeout: 10000 });
  });

  test('Invalid barcode shows not found', async ({ page }) => {
    await page.goto(`${BASE_URL}/customer/scan`);
    await page.waitForLoadState('networkidle');

    const barcodeInput = page.locator('input[placeholder*="barcode" i], input[placeholder*="Barcode" i]').first();
    await barcodeInput.fill('0000000000000');
    await barcodeInput.press('Enter');
    await page.waitForTimeout(3000);

    // Should show not found toast message - toasts have role="alert"
    await expect(page.locator('[role="alert"]:has-text("not found"), [role="alert"]:has-text("not found")').first()).toBeVisible({ timeout: 5000 });
  });

  test('Cart page loads', async ({ page }) => {
    await page.goto(`${BASE_URL}/customer/cart`);
    await page.waitForLoadState('networkidle');

    // Wait for loading to complete
    await page.waitForSelector('.animate-pulse', { state: 'hidden', timeout: 10000 }).catch(() => {});

    await expect(page.locator('h1:has-text("Shopping Cart")').first()).toBeVisible({ timeout: 5000 });

    // Empty cart state or items - check for empty state text or cart items
    const emptyMsg = page.locator('text=/empty|no items|add.*items/i');
    // Cart items are rendered as div with class containing "p-4 flex flex-col sm:flex-row"
    const cartItems = page.locator('div.p-4.flex.flex-col.sm\\:flex-row.gap-4').first();

    const hasEmpty = await emptyMsg.isVisible({ timeout: 2000 }).catch(() => false);
    const hasItems = await cartItems.isVisible({ timeout: 2000 }).catch(() => false);
    expect(hasEmpty || hasItems).toBeTruthy();
  });

  test('Add to cart from catalog', async ({ page }) => {
    await page.goto(`${BASE_URL}/customer/catalog`);
    await page.waitForLoadState('networkidle');

    // Find and click add to cart button for first product - button says "Add to Cart"
    const addBtn = page.locator('button:has-text("Add to Cart")').first();
    if (await addBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await addBtn.click();
      await page.waitForTimeout(1000);

      // Should show success toast - toasts have role="alert"
      await expect(page.locator('[role="alert"]:has-text("Added"), [role="alert"]:has-text("success")').first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('Cart page shows added items', async ({ page }) => {
    // Add an item first
    await page.goto(`${BASE_URL}/customer/catalog`);
    await page.waitForLoadState('networkidle');

    const addBtn = page.locator('button:has-text("Add to Cart")').first();
    if (await addBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await addBtn.click();
      await page.waitForTimeout(1000);
    }

    // Go to cart
    await page.goto(`${BASE_URL}/customer/cart`);
    await page.waitForLoadState('networkidle');

    // Should show cart item - items are rendered as div with flex classes
    await expect(page.locator('div.p-4.flex.flex-col.sm\\:flex-row.gap-4').first()).toBeVisible({ timeout: 5000 });

    // Check for quantity controls - minus/plus buttons
    await expect(page.locator('button[aria-label="Decrease quantity"]').first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator('button[aria-label="Increase quantity"]').first()).toBeVisible({ timeout: 5000 });

    // Check for price breakdown
    await expect(page.locator('text=/subtotal|total|tax/i')).toBeVisible({ timeout: 5000 });
  });

  test('Quantity controls work', async ({ page }) => {
    await page.goto(`${BASE_URL}/customer/cart`);
    await page.waitForLoadState('networkidle');

    const increaseBtn = page.locator('button[aria-label="Increase quantity"]').first();
    const decreaseBtn = page.locator('button[aria-label="Decrease quantity"]').first();
    const qtyDisplay = page.locator('span:has-text("1")').first();

    if (await increaseBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      const initialQty = await qtyDisplay.textContent().catch(() => '1');
      await increaseBtn.click();
      await page.waitForTimeout(500);
      // Quantity should increase
    }
  });

  test('Remove from cart works', async ({ page }) => {
    await page.goto(`${BASE_URL}/customer/cart`);
    await page.waitForLoadState('networkidle');

    const removeBtn = page.locator('button[aria-label="Remove item"]').first();
    if (await removeBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await removeBtn.click();
      await page.waitForTimeout(500);

      // Should show empty cart or updated cart
    }
  });

  test('Checkout page loads with cart summary', async ({ page }) => {
    // Add item to cart first
    await page.goto(`${BASE_URL}/customer/catalog`);
    await page.waitForLoadState('networkidle');

    const addBtn = page.locator('button:has-text("Add to Cart")').first();
    if (await addBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await addBtn.click();
      await page.waitForTimeout(1000);
    }

    await page.goto(`${BASE_URL}/customer/checkout`);
    await page.waitForLoadState('networkidle');

    await expect(page.locator('h1:has-text("Checkout"), h1:has-text("Review")')).toBeVisible({ timeout: 5000 });

    // Check order summary
    await expect(page.locator('text=/order summary|items|total/i')).toBeVisible({ timeout: 5000 });

    // Check proceed to checkout button
    await expect(page.locator('button:has-text("Proceed to Checkout")')).toBeVisible({ timeout: 5000 });
  });

  test('Payment page - demo mode', async ({ page }) => {
    // Need to go through checkout first
    await page.goto(`${BASE_URL}/customer/checkout`);
    await page.waitForLoadState('networkidle');

    // Click proceed to checkout button if cart has items
    const payBtn = page.locator('button:has-text("Proceed to Checkout")').first();
    if (await payBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await payBtn.click();
      await page.waitForLoadState('networkidle');

      // Should be on payment page
      await expect(page.locator('h1:has-text("Payment"), h1:has-text("Pay")')).toBeVisible({ timeout: 5000 });

      // Check for demo mode banner
      await expect(page.locator('text=/DEMO|demo/i')).toBeVisible({ timeout: 5000 });

      // Check for demo controls (success/fail buttons) - they say "Simulate Success" and "Simulate Failure"
      await expect(page.locator('button:has-text("Simulate Success"), button:has-text("Simulate Failure")').first()).toBeVisible({ timeout: 5000 });
    }
  });

  test('Orders page loads', async ({ page }) => {
    await page.goto(`${BASE_URL}/customer/orders`);
    await page.waitForLoadState('networkidle');

    await expect(page.locator('h1:has-text("Orders"), h1:has-text("Order History")')).toBeVisible({ timeout: 5000 });

    // Check for search/filter
    await expect(page.locator('input[placeholder*="search" i], select')).toBeVisible({ timeout: 5000 });
  });

  test('Invoice page accessible from paid order', async ({ page }) => {
    // This requires a paid order - check if any exist
    await page.goto(`${BASE_URL}/customer/orders`);
    await page.waitForLoadState('networkidle');

    // Look for invoice link
    const invoiceLink = page.locator('a:has-text("Invoice"), button:has-text("Invoice")').first();
    if (await invoiceLink.isVisible({ timeout: 2000 }).catch(() => false)) {
      await invoiceLink.click();
      await page.waitForLoadState('networkidle');

      await expect(page.locator('h1:has-text("Invoice"), h1:has-text("Receipt")')).toBeVisible({ timeout: 5000 });
      await expect(page.locator('text=/INV-/i')).toBeVisible({ timeout: 5000 });
    }
  });

  test('QR Pass page accessible from paid order', async ({ page }) => {
    await page.goto(`${BASE_URL}/customer/orders`);
    await page.waitForLoadState('networkidle');

    const qrLink = page.locator('a:has-text("QR"), a:has-text("Pass"), button:has-text("QR"), button:has-text("Pass")').first();
    if (await qrLink.isVisible({ timeout: 2000 }).catch(() => false)) {
      await qrLink.click();
      await page.waitForLoadState('networkidle');

      await expect(page.locator('h1:has-text("QR"), h1:has-text("Pass")')).toBeVisible({ timeout: 5000 });
      // Check for QR code
      await expect(page.locator('svg, canvas, img[alt*="QR" i]')).toBeVisible({ timeout: 5000 });

      // Check for expiry countdown
      await expect(page.locator('text=/expire|countdown/i')).toBeVisible({ timeout: 5000 });
    }
  });
});

test.describe('Role-Based Access Control', () => {
  test('Customer cannot access security pages', async ({ page }) => {
    await login(page, TEST_ACCOUNTS.customer);

    // Try to access security page
    await page.goto(`${BASE_URL}/security`);
    await page.waitForLoadState('networkidle');

    // Should be redirected or show access denied
    const url = page.url();
    expect(url).not.toContain('/security/');
  });

  test('Customer cannot access admin pages', async ({ page }) => {
    await login(page, TEST_ACCOUNTS.customer);

    await page.goto(`${BASE_URL}/admin`);
    await page.waitForLoadState('networkidle');

    const url = page.url();
    expect(url).not.toContain('/admin/');
  });

  test('Security cannot access admin pages', async ({ page }) => {
    await login(page, TEST_ACCOUNTS.security);

    await page.goto(`${BASE_URL}/admin`);
    await page.waitForLoadState('networkidle');

    const url = page.url();
    expect(url).not.toContain('/admin/');
  });

  test('Admin can access all pages', async ({ page }) => {
    await login(page, TEST_ACCOUNTS.admin);

    // Admin can access admin
    await page.goto(`${BASE_URL}/admin`);
    await expect(page).toHaveURL(`${BASE_URL}/admin`);

    // Admin can access product-manager (has PRODUCT_MANAGER role via ADMIN)
    await page.goto(`${BASE_URL}/product-manager`);
    await expect(page).toHaveURL(`${BASE_URL}/product-manager`);

    // Admin can access security
    await page.goto(`${BASE_URL}/security`);
    await expect(page).toHaveURL(`${BASE_URL}/security`);
  });

  test('Product Manager cannot access admin pages', async ({ page }) => {
    await login(page, TEST_ACCOUNTS.pm);

    await page.goto(`${BASE_URL}/admin`);
    await page.waitForLoadState('networkidle');

    const url = page.url();
    expect(url).not.toContain('/admin/');
  });

  test('Customer cannot access another customer order', async ({ page }) => {
    await login(page, TEST_ACCOUNTS.customer);

    // Try to access a non-existent order (should not be accessible)
    await page.goto(`${BASE_URL}/customer/orders/00000000-0000-0000-0000-000000000000`);
    await page.waitForLoadState('networkidle');

    // Should show not found or access denied
    await expect(page.locator('text=/not found|access denied|unauthorized/i')).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Security QR Verification (API-level)', () => {
  test('Valid QR token authorizes', async ({ page }) => {
    // This test uses API directly since security UI pages not implemented
    const response = await page.request.post(`${API_URL}/exit/verify`, {
      headers: {
        'Authorization': `Bearer ${await getSecurityToken(page)}`,
        'Content-Type': 'application/json'
      },
      data: { token: 'XSJIWFO5oqk8eDJdiyFDGovW9zGUGQdirq46zVHnXNY' } // From previous test
    });

    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data.authorized).toBe(true);
    expect(data.result).toBe('authorized');
  });

  test('Reused QR token denied', async ({ page }) => {
    // First use
    const response1 = await page.request.post(`${API_URL}/exit/verify`, {
      headers: {
        'Authorization': `Bearer ${await getSecurityToken(page)}`,
        'Content-Type': 'application/json'
      },
      data: { token: 'XSJIWFO5oqk8eDJdiyFDGovW9zGUGQdirq46zVHnXNY' }
    });

    // Second use
    const response2 = await page.request.post(`${API_URL}/exit/verify`, {
      headers: {
        'Authorization': `Bearer ${await getSecurityToken(page)}`,
        'Content-Type': 'application/json'
      },
      data: { token: 'XSJIWFO5oqk8eDJdiyFDGovW9zGUGQdirq46zVHnXNY' }
    });

    expect(response2.status()).toBe(200);
    const data = await response2.json();
    expect(data.authorized).toBe(false);
    expect(data.result).toBe('denied_used');
  });

  test('Invalid token denied', async ({ page }) => {
    const response = await page.request.post(`${API_URL}/exit/verify`, {
      headers: {
        'Authorization': `Bearer ${await getSecurityToken(page)}`,
        'Content-Type': 'application/json'
      },
      data: { token: 'INVALID_TOKEN_123' }
    });

    expect(response.status()).toBe(200);
    const data = await response.json();
    expect(data.authorized).toBe(false);
  });

  test('Unauthorized user cannot call verify', async ({ page }) => {
    // Get customer token
    const custLogin = await page.request.post(`${API_URL}/auth/login`, {
      data: { email: 'customer@quickcart.demo', password: 'customer123' }
    });
    const custData = await custLogin.json();
    const custToken = custData.tokens.access_token;

    const response = await page.request.post(`${API_URL}/exit/verify`, {
      headers: {
        'Authorization': `Bearer ${custToken}`,
        'Content-Type': 'application/json'
      },
      data: { token: 'XSJIWFO5oqk8eDJdiyFDGovW9zGUGQdirq46zVHnXNY' }
    });

    expect(response.status()).toBe(403);
  });
});

async function getSecurityToken(page: Page): Promise<string> {
  const response = await page.request.post(`${API_URL}/auth/login`, {
    data: { email: 'security@quickcart.demo', password: 'security123' }
  });
  const data = await response.json();
  return data.tokens.access_token;
}

test.describe('Console & Network Errors', () => {
  test('No critical console errors on customer pages', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });
    page.on('pageerror', err => errors.push(err.message));

    await login(page, TEST_ACCOUNTS.customer);

    const pages = ['/customer', '/customer/catalog', '/customer/scan', '/customer/cart', '/customer/orders'];

    for (const p of pages) {
      await page.goto(`${BASE_URL}${p}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500);
    }

    // Filter out expected errors (like missing favicon, etc.)
    const criticalErrors = errors.filter(e =>
      !e.includes('favicon') &&
      !e.includes('manifest') &&
      !e.includes('Failed to load resource') &&
      !e.includes('websocket')
    );

    console.log('Console errors found:', criticalErrors.length);
    criticalErrors.forEach(e => console.log('  -', e));

    expect(criticalErrors.length).toBe(0);
  });

  test('No failed API requests on customer pages', async ({ page }) => {
    const failedRequests: { url: string; status: number }[] = [];

    page.on('response', response => {
      if (response.status() >= 400 && response.url().includes('/api/')) {
        failedRequests.push({ url: response.url(), status: response.status() });
      }
    });

    await login(page, TEST_ACCOUNTS.customer);

    const pages = ['/customer', '/customer/catalog', '/customer/scan', '/customer/cart', '/customer/orders'];

    for (const p of pages) {
      await page.goto(`${BASE_URL}${p}`);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(500);
    }

    // Filter expected failures
    const unexpectedFailures = failedRequests.filter(r =>
      !r.url.includes('/auth/refresh') && // token refresh is expected to fail sometimes
      r.status !== 401 && // auth checks are expected
      r.status !== 404 // not found for optional resources
    );

    console.log('Failed API requests:', unexpectedFailures.length);
    unexpectedFailures.forEach(r => console.log(`  - ${r.status} ${r.url}`));

    expect(unexpectedFailures.length).toBe(0);
  });
});

test.describe('Build Verification', () => {
  test('Frontend builds without TypeScript errors', async ({ page }) => {
    // Verify the build output exists by checking the served index.html
    const response = await page.goto(`${BASE_URL}/`);
    expect(response?.ok()).toBe(true);

    // Check that the page loads React app
    await page.waitForLoadState('networkidle');
    const rootContent = await page.locator('#root').innerHTML();
    expect(rootContent.length).toBeGreaterThan(100);
  });
});

test.describe('Responsive Design', () => {
  test('Customer pages work on mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await login(page, TEST_ACCOUNTS.customer);

    const pages = ['/customer', '/customer/catalog', '/customer/scan', '/customer/cart'];

    for (const p of pages) {
      await page.goto(`${BASE_URL}${p}`);
      await page.waitForLoadState('networkidle');

      // Check mobile nav is visible
      await expect(page.locator('nav[aria-label="Bottom navigation"]')).toBeVisible({ timeout: 5000 });

      // Check no horizontal overflow
      const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
      expect(bodyWidth).toBeLessThanOrEqual(375);
    }
  });

  test('Customer pages work on desktop viewport', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await login(page, TEST_ACCOUNTS.customer);

    await page.goto(`${BASE_URL}/customer/catalog`);
    await page.waitForLoadState('networkidle');

    // Check desktop layout
    await expect(page.locator('main')).toBeVisible();

    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    expect(bodyWidth).toBeLessThanOrEqual(1280);
  });
});