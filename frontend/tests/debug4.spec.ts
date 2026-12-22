import { test } from '@playwright/test';
const BASE_URL = 'http://localhost:5175';

test('debug - check React component tree', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));

  // Go to root first
  await page.goto(`${BASE_URL}/`);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  console.log('Root URL:', page.url());
  console.log('Console errors:', errors);

  const rootContent = await page.locator('#root').innerHTML();
  console.log('Root HTML:', rootContent);

  // Check if router is working by looking for any rendered content
  const hasContent = rootContent.length > 100;
  console.log('Has content:', hasContent);
});