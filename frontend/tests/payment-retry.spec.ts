import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

// Test user credentials (from seed data)
const CUSTOMER_EMAIL = 'customer@quickcart.test';
const CUSTOMER_PASSWORD = 'customer123';

async function login(page: any, email: string, password: string) {
  await page.goto(`${BASE_URL}/auth/login`);
  await page.waitForLoadState('networkidle');

  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', password);
  await page.click('button[type="submit"]');

  await page.waitForURL('**/customer/**');
  await page.waitForLoadState('networkidle');
}

async function addProductToCart(page: any, productIndex: number = 0) {
  // Go to catalog
  await page.goto(`${BASE_URL}/customer/catalog`);
  await page.waitForLoadState('networkidle');

  // Click on a product
  const productCards = page.locator('[data-testid="product-card"], .product-card, article:has(h3)').first();
  await expect(productCards).toBeVisible({ timeout: 10000 });

  // Find add to cart button
  const addButton = page.locator('button:has-text("Add to Cart"), button:has-text("Add"), [data-testid="add-to-cart"]').first();
  await expect(addButton).toBeVisible({ timeout: 5000 });
  await addButton.click();

  await page.waitForTimeout(1000);
  await page.waitForLoadState('networkidle');
}

async function goToCart(page: any) {
  await page.goto(`${BASE_URL}/customer/cart`);
  await page.waitForLoadState('networkidle');
}

async function proceedToCheckout(page: any) {
  // Click checkout button
  const checkoutButton = page.locator('button:has-text("Checkout"), button:has-text("Proceed to Checkout"), [data-testid="checkout-button"]').first();
  await expect(checkoutButton).toBeVisible({ timeout: 5000 });
  await checkoutButton.click();

  await page.waitForLoadState('networkidle');
}

async function completeCheckout(page: any) {
  // On checkout page, click Pay button (submit button)
  const payButton = page.locator('button[type="submit"]:has-text("Pay"), button:has-text("Pay")').first();
  await expect(payButton).toBeVisible({ timeout: 5000 });
  await payButton.click();

  await page.waitForLoadState('networkidle');
}

async function failPayment(page: any) {
  // On payment page, click Fail Payment button
  const failButton = page.locator('button:has-text("Fail Payment"), button:has-text("Fail")').first();
  await expect(failButton).toBeVisible({ timeout: 10000 });
  await failButton.click();

  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(2000);
}

async function retryPayment(page: any) {
  // Click Try Again button
  const tryAgainButton = page.locator('button:has-text("Try Again")').first();
  await expect(tryAgainButton).toBeVisible({ timeout: 5000 });
  await tryAgainButton.click();

  await page.waitForLoadState('networkidle');
}

async function completePaymentOnRetry(page: any) {
  // On retry checkout page, click Pay button again
  const payButton = page.locator('button[type="submit"]:has-text("Pay"), button:has-text("Pay")').first();
  await expect(payButton).toBeVisible({ timeout: 5000 });
  await payButton.click();

  await page.waitForLoadState('networkidle');
}

async function completePaymentOnPaymentPage(page: any) {
  // On payment page, click Complete Payment button
  const completeButton = page.locator('button:has-text("Complete Payment"), button:has-text("Complete")').first();
  await expect(completeButton).toBeVisible({ timeout: 10000 });
  await completeButton.click();

  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);
}

async function verifyPaymentSuccess(page: any) {
  // Verify success message or redirect to order details
  await expect(page.locator('text=Payment Successful, text=Payment successful!, text=Order.*confirmed')).toBeVisible({ timeout: 10000 });
}

async function verifyOrderPaid(page: any, orderId: string) {
  await page.goto(`${BASE_URL}/customer/orders/${orderId}`);
  await page.waitForLoadState('networkidle');
  await expect(page.locator('text=Paid, text=paid, [data-status="paid"]')).toBeVisible({ timeout: 5000 });
}

test.describe('Payment Retry Flow', () => {
  test.beforeEach(async ({ page }) => {
    // Clear any existing auth state
    await page.goto(BASE_URL);
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
  });

  test('Complete payment retry flow: failure -> retry -> success', async ({ page }) => {
    test.setTimeout(120000);

    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', err => consoleErrors.push(err.message));

    // Step 1: Login as customer
    console.log('Step 1: Login as customer');
    await login(page, CUSTOMER_EMAIL, CUSTOMER_PASSWORD);
    console.log('Logged in successfully');

    // Step 2: Add product to cart
    console.log('Step 2: Add product to cart');
    await addProductToCart(page);
    console.log('Product added to cart');

    // Step 3: Go to cart and proceed to checkout
    console.log('Step 3: Proceed to checkout');
    await goToCart(page);
    await proceedToCheckout(page);
    console.log('On checkout page');

    // Step 4: Complete checkout to create order with pending payment
    console.log('Step 4: Complete checkout');
    await completeCheckout(page);
    console.log('Order created, on payment page');

    // Step 5: Get the payment ID from URL
    const paymentUrl = page.url();
    const paymentIdMatch = paymentUrl.match(/\/payment\/([^/]+)/);
    expect(paymentIdMatch).toBeTruthy();
    const paymentId = paymentIdMatch![1];
    console.log(`Payment ID: ${paymentId}`);

    // Step 6: Fail the payment
    console.log('Step 6: Fail payment');
    await failPayment(page);
    console.log('Payment failed');

    // Step 7: Verify we're still on payment page with failed status
    await expect(page.locator('text=Payment Failed, text=Payment failed')).toBeVisible({ timeout: 10000 });
    console.log('Payment failure confirmed');

    // Step 8: Click Try Again
    console.log('Step 8: Click Try Again');
    await retryPayment(page);
    console.log('Navigated to retry checkout');

    // Step 9: Verify we're on checkout page with order ID
    const retryUrl = page.url();
    expect(retryUrl).toContain('/customer/checkout/');
    const orderIdMatch = retryUrl.match(/\/customer\/checkout\/([^/]+)/);
    expect(orderIdMatch).toBeTruthy();
    const orderId = orderIdMatch![1];
    console.log(`Retry order ID: ${orderId}`);

    // Step 10: Click Pay again on retry checkout page
    console.log('Step 10: Click Pay on retry checkout');
    await completePaymentOnRetry(page);
    console.log('Retried payment, back on payment page');

    // Step 11: Complete the payment on payment page
    console.log('Step 11: Complete payment');
    await completePaymentOnPaymentPage(page);
    console.log('Payment completed');

    // Step 12: Verify payment success
    console.log('Step 12: Verify payment success');
    await verifyPaymentSuccess(page);
    console.log('Payment success verified');

    // Step 13: Verify order is marked as paid
    console.log('Step 13: Verify order is paid');
    await verifyOrderPaid(page, orderId);
    console.log('Order confirmed as paid');

    // Check for console errors
    console.log('Console errors:', consoleErrors);
    expect(consoleErrors.filter(e => !e.includes('favicon') && !e.includes('manifest'))).toHaveLength(0);
  });

  test('Repeated failure scenario: fail -> retry -> fail -> retry -> success', async ({ page }) => {
    test.setTimeout(180000);

    const consoleErrors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', err => consoleErrors.push(err.message));

    // Step 1: Login as customer
    console.log('Step 1: Login as customer');
    await login(page, CUSTOMER_EMAIL, CUSTOMER_PASSWORD);
    console.log('Logged in successfully');

    // Step 2: Add product to cart
    console.log('Step 2: Add product to cart');
    await addProductToCart(page);
    console.log('Product added to cart');

    // Step 3: Go to cart and proceed to checkout
    console.log('Step 3: Proceed to checkout');
    await goToCart(page);
    await proceedToCheckout(page);
    console.log('On checkout page');

    // Step 4: Complete checkout to create order with pending payment
    console.log('Step 4: Complete checkout');
    await completeCheckout(page);
    console.log('Order created, on payment page');

    // First failure cycle
    console.log('=== First failure cycle ===');
    await failPayment(page);
    await expect(page.locator('text=Payment Failed, text=Payment failed')).toBeVisible({ timeout: 10000 });
    await retryPayment(page);
    await completePaymentOnRetry(page);

    // Second failure cycle
    console.log('=== Second failure cycle ===');
    await failPayment(page);
    await expect(page.locator('text=Payment Failed, text=Payment failed')).toBeVisible({ timeout: 10000 });
    await retryPayment(page);
    await completePaymentOnRetry(page);

    // Final success
    console.log('=== Final success ===');
    await completePaymentOnPaymentPage(page);
    await verifyPaymentSuccess(page);

    // Get order ID from URL
    const finalUrl = page.url();
    const orderIdMatch = finalUrl.match(/\/customer\/orders\/([^/]+)/);
    if (orderIdMatch) {
      await verifyOrderPaid(page, orderIdMatch[1]);
    }

    // Check for console errors
    console.log('Console errors:', consoleErrors);
    expect(consoleErrors.filter(e => !e.includes('favicon') && !e.includes('manifest'))).toHaveLength(0);
  });
});

test.describe('Regression Checks', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL);
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
  });

  test('Normal payment flow still works (no retry needed)', async ({ page }) => {
    test.setTimeout(120000);

    // Login
    await login(page, CUSTOMER_EMAIL, CUSTOMER_PASSWORD);

    // Add product
    await addProductToCart(page);

    // Checkout
    await goToCart(page);
    await proceedToCheckout(page);
    await completeCheckout(page);

    // Complete payment directly
    await completePaymentOnPaymentPage(page);

    // Verify success
    await verifyPaymentSuccess(page);
    console.log('Normal payment flow works correctly');
  });

  test('Invoice and QR pass are generated after successful payment', async ({ page }) => {
    test.setTimeout(120000);

    await login(page, CUSTOMER_EMAIL, CUSTOMER_PASSWORD);
    await addProductToCart(page);
    await goToCart(page);
    await proceedToCheckout(page);
    await completeCheckout(page);
    await completePaymentOnPaymentPage(page);

    // Check for invoice and QR pass buttons
    await expect(page.locator('text=View Invoice, text=Invoice')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=QR Checkout Pass, text=QR Pass')).toBeVisible({ timeout: 10000 });
    console.log('Invoice and QR pass available after payment');
  });

  test('QR pass verification works after payment', async ({ page }) => {
    test.setTimeout(120000);

    // This would require security staff login - skipping for now
    // as it needs a separate security staff user
    console.log('QR pass verification test - needs security staff credentials');
    test.skip();
  });
});