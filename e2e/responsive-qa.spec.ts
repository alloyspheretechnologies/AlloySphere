import { test, expect } from "@playwright/test";

const VIEWPORTS = [320, 360, 375, 390, 430, 768, 1024, 1440, 1920];
const PUBLIC_PAGES = [
  "/",
  "/about",
  "/contact",
  "/discover",
  "/opportunities",
  "/insights",
  "/login",
  "/role-selection",
];

test.describe("AlloySphere Responsive & QA Verification", () => {
  for (const width of VIEWPORTS) {
    test(`no horizontal overflow across public pages at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });

      for (const path of PUBLIC_PAGES) {
        await page.goto(path, { waitUntil: "domcontentloaded" });
        const overflow = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        }));
        expect(
          overflow.scrollWidth,
          `Horizontal overflow on ${path} at ${width}px: scrollWidth=${overflow.scrollWidth} > innerWidth=${overflow.innerWidth}`
        ).toBeLessThanOrEqual(overflow.innerWidth);
      }
    });
  }

  test("mobile hamburger menu opens, navigates, and closes automatically", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/", { waitUntil: "load" });

    const menuToggle = page.getByRole("button", { name: /navigation menu/i });
    await expect(menuToggle).toBeVisible();
    await expect(async () => {
      await menuToggle.click();
      await expect(menuToggle).toHaveAttribute("aria-expanded", "true", { timeout: 1000 });
    }).toPass({ timeout: 5000 });

    const mobileMenu = page.locator("#public-mobile-menu");
    await expect(mobileMenu).toBeVisible();

    await mobileMenu.getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(mobileMenu).toBeHidden();
  });

  test("logo redirects home, email links are mailto:, icons load, and 404 renders", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/contact", { waitUntil: "domcontentloaded" });

    // Email links
    const supportEmail = page.locator('a[href="mailto:support@alloysphere.online"]').first();
    await expect(supportEmail).toBeVisible();

    // Logo redirects to /
    await page.getByRole("link", { name: "AlloySphere Home" }).first().click();
    await expect(page).toHaveURL(/\/$/);

    // Favicon / icon endpoints
    const iconRes = await page.request.get("/icon");
    expect(iconRes.status()).toBe(200);
    const appleRes = await page.request.get("/apple-icon");
    expect(appleRes.status()).toBe(200);
    const manifestRes = await page.request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);

    // Custom 404 page
    const notFoundRes = await page.goto("/this-page-does-not-exist-404", {
      waitUntil: "domcontentloaded",
    });
    expect(notFoundRes?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: /this page isn.t here/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /browse startups/i })).toBeVisible();
  });
});
