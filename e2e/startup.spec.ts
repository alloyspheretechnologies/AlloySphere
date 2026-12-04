import { test, expect } from '@playwright/test';

test.describe('Startup Workflows', () => {
  test('should require authentication to access dashboard', async ({ page }) => {
    // If we go to dashboard without auth, middleware should redirect to login
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/.*\/login/);
  });

  test('should keep the public discover page open to signed-out visitors', async ({ page }) => {
    // /discover is a public SEO page (see lib/supabase/middleware.ts); it must not bounce to login.
    await page.goto('/discover');
    await expect(page).toHaveURL(/\/discover$/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});
