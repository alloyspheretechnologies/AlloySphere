import { test, expect } from '@playwright/test';

/**
 * Smoke tests for the public site and the sign-in gate. They need no account,
 * so they run in CI against a production build. Each public page must load,
 * render a heading, and throw no uncaught browser errors, even when the
 * database is unreachable (CI points Supabase at a dummy project).
 */

const PUBLIC_PAGES = [
  '/',
  '/about',
  '/contact',
  '/terms',
  '/privacy',
  '/insights',
  '/opportunities',
  '/discover',
  '/jobs',
  '/login',
];

for (const path of PUBLIC_PAGES) {
  test(`public page ${path} loads without errors`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
    expect(response?.status(), `HTTP status for ${path}`).toBeLessThan(400);
    await expect(page.locator('h1').first()).toBeVisible();
    // Let client components mount and run their first effects.
    await page.waitForTimeout(500);
    expect(pageErrors, `uncaught errors on ${path}`).toEqual([]);
  });
}

const PROTECTED_PAGES = ['/home', '/feed', '/investments', '/pitch-requests', '/shortlist', '/workspace', '/settings'];

for (const path of PROTECTED_PAGES) {
  test(`signed-out visit to ${path} redirects to login`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  });
}

test('metadata files are served', async ({ request }) => {
  for (const path of ['/robots.txt', '/sitemap.xml', '/manifest.webmanifest']) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
  }
});

test('unknown pages return 404 with a page, not a crash', async ({ page }) => {
  const response = await page.goto('/this-page-does-not-exist');
  expect(response?.status()).toBe(404);
  await expect(page.locator('body')).toContainText(/this page isn.t here/i);
});
