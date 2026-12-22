import { test } from '@playwright/test';
const BASE_URL = 'http://localhost:5173';

test('debug login page - wait longer', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));

  await page.goto(`${BASE_URL}/login`);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(10000); // Wait longer

  console.log('Console errors:', errors);

  // Check if React root has content
  const rootContent = await page.locator('#root').innerHTML();
  console.log('Root HTML length:', rootContent.length);
  console.log('Root HTML:', rootContent);

  // Check current URL
  console.log('Current URL:', page.url());

  // Check for any text content
  const allText = await page.locator('body').textContent();
  console.log('All body text:', allText);
});