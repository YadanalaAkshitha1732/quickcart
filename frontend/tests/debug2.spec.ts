import { test } from '@playwright/test';
const BASE_URL = 'http://localhost:5173';

test('debug login page with console', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));

  await page.goto(`${BASE_URL}/login`);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000);

  console.log('Console errors:', errors);

  // Check if React root has content
  const rootContent = await page.locator('#root').innerHTML();
  console.log('Root HTML length:', rootContent.length);
  console.log('Root HTML preview:', rootContent.substring(0, 500));

  // Check for React devtools
  const hasReact = await page.evaluate(() => window.__REACT_DEVTOOLS_GLOBAL_HOOK__);
  console.log('React devtools:', hasReact);
});