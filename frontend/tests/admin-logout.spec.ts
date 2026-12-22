import { test, expect } from '@playwright/test';

test.describe('Admin Logout', () => {
  test('admin can login and logout', async ({ page }) => {
    // Navigate to login page
    await page.goto('http://localhost:5173/login');
    await expect(page).toHaveURL(/.*login/);

    // Fill in admin credentials
    await page.fill('input[name="email"]', 'admin@quickcart.demo');
    await page.fill('input[name="password"]', 'Root@1234');

    // Click login button
    await page.click('button[type="submit"]');

    // Wait for redirect to dashboard
    await page.waitForURL('**/admin/dashboard', { timeout: 10000 });

    // Verify we're on admin dashboard
    await expect(page).toHaveURL(/.*admin\/dashboard/);

    // Find and click logout button - typically in user menu or header
    // The logout might be in a dropdown menu
    const userMenuButton = page.locator('button:has-text("Admin User"), button[aria-label*="user"], button[aria-label*="menu"]').first();

    // Try different common logout patterns
    if (await userMenuButton.isVisible({ timeout: 2000 }).catch(() => false)) {
      await userMenuButton.click();
      await page.click('text=Logout, text=Sign out, button:has-text("Logout")');
    } else {
      // Try direct logout button
      const logoutBtn = page.locator('button:has-text("Logout"), a:has-text("Logout")').first();
      if (await logoutBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await logoutBtn.click();
      }
    }

    // Wait for redirect to login page
    await page.waitForURL('**/login', { timeout: 10000 });
    await expect(page).toHaveURL(/.*login/);

    // Verify we're logged out - login form should be visible
    await expect(page.locator('input[name="email"]')).toBeVisible();
    await expect(page.locator('input[name="password"]')).toBeVisible();
  });

  test('admin logout clears session', async ({ page }) => {
    // Login first
    await page.goto('http://localhost:5173/login');
    await page.fill('input[name="email"]', 'admin@quickcart.demo');
    await page.fill('input[name="password"]', 'Root@1234');
    await page.click('button[type="submit"]');
    await page.waitForURL('**/admin/dashboard');

    // Logout
    const userMenuButton = page.locator('button:has-text("Admin User"), button[aria-label*="user"]').first();
    if (await userMenuButton.isVisible({ timeout: 2000 }).catch(() => false)) {
      await userMenuButton.click();
      await page.click('text=Logout, text=Sign out');
    } else {
      await page.click('button:has-text("Logout"), a:has-text("Logout")');
    }
    await page.waitForURL('**/login');

    // Try to access admin dashboard directly - should redirect to login
    await page.goto('http://localhost:5173/admin/dashboard');
    await page.waitForURL('**/login', { timeout: 5000 });
    await expect(page).toHaveURL(/.*login/);
  });
});