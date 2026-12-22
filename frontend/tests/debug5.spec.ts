import { test } from '@playwright/test';
const BASE_URL = 'http://localhost:5173';

test('debug - check React state', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));

  await page.goto(`${BASE_URL}/login`);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(5000);

  console.log('Console errors:', errors);

  // Check React Query state via devtools
  const queryState = await page.evaluate(() => {
    const root = document.querySelector('#root');
    return root?.innerHTML;
  });
  console.log('Root HTML:', queryState);

  // Check if we're stuck in loading
  const allText = await page.locator('body').textContent();
  console.log('All body text:', allText);

  // Check for loading spinner
  const hasLoading = await page.locator('text=Loading').count();
  console.log('Has Loading text:', hasLoading);

  const hasSpinner = await page.locator('[role="status"]').count();
  console.log('Has spinner:', hasSpinner);
});