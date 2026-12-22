import { test } from '@playwright/test';
const BASE_URL = 'http://localhost:5173';

test('debug login page', async ({ page }) => {
  const errors: string[] = [];
  const logs: string[] = [];
  page.on('console', msg => {
    logs.push(`${msg.type()}: ${msg.text()}`);
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));

  await page.goto(`${BASE_URL}/auth/login`);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  console.log('All console logs:', logs);
  console.log('Console errors:', errors);

  // Print all h1, h2 elements
  const headings = await page.locator('h1, h2').allTextContents();
  console.log('Headings:', headings);

  // Print all inputs
  const inputs = await page.locator('input').all();
  for (const input of inputs) {
    const type = await input.getAttribute('type');
    const placeholder = await input.getAttribute('placeholder');
    console.log(`Input: type=${type}, placeholder=${placeholder}`);
  }

  // Print all buttons
  const buttons = await page.locator('button').allTextContents();
  console.log('Buttons:', buttons);

  // Print page title
  console.log('Page title:', await page.title());

  // Print body text (first 500 chars)
  const bodyText = await page.locator('body').textContent();
  console.log('Body text:', bodyText?.substring(0, 500));
});