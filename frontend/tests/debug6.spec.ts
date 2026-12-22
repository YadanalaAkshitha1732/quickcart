import { test } from '@playwright/test';
const BASE_URL = 'http://localhost:5173';

test('debug - check React Query state', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
    else if (msg.type() === 'log') console.log('CONSOLE LOG:', msg.text());
  });
  page.on('pageerror', err => errors.push(err.message));

  // Add a script to expose React Query state
  await page.addInitScript(() => {
    // Wait for React Query to be available
    const checkQueryClient = () => {
      if (window.__REACT_QUERY_CLIENT__) {
        console.log('React Query Client found');
        const client = window.__REACT_QUERY_CLIENT__;
        const query = client.getQueryCache().find({ queryKey: ['currentUser'] });
        if (query) {
          console.log('currentUser query state:', {
            status: query.state.status,
            isLoading: query.state.isLoading,
            isFetching: query.state.fetchStatus === 'fetching',
            data: query.state.data,
            error: query.state.error
          });
        } else {
          console.log('currentUser query not found in cache');
        }
      } else {
        setTimeout(checkQueryClient, 100);
      }
    };
    checkQueryClient();
  });

  await page.goto(`${BASE_URL}/auth/login`);
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);

  console.log('Console errors:', errors);

  const rootContent = await page.locator('#root').innerHTML();
  console.log('Root HTML:', rootContent);

  const allText = await page.locator('body').textContent();
  console.log('All body text:', allText);
});