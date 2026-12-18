import { test, expect } from '@playwright/test';

/**
 * Every JPEG/PNG image comes with a WebP version (the theme's
 * Includes/WebPSources.ss): <picture><source type="image/webp"><img></picture>,
 * the <img> being the fallback for older browsers. A template that renders a
 * photo without the include fails here.
 */
const pages = ['/', '/services', '/services/patios-and-paving', '/about-us', '/contact-us', '/locations', '/locations/westbrook-yard'];

test.beforeEach(async ({ context, baseURL }) => {
  await context.addCookies([{ name: 'CookieConsent', value: 'Necessary', url: baseURL }]);
});

test('every JPEG/PNG has a WebP source', async ({ page }) => {
  for (const path of pages) {
    await page.goto(path);
    const missing = await page.evaluate(() =>
      [...document.querySelectorAll('img[src]')]
        .filter((img) => /\.(jpe?g|png)(\?|$)/i.test(img.getAttribute('src')))
        .filter((img) => !img.closest('picture')?.querySelector('source[type="image/webp"]'))
        .map((img) => img.getAttribute('src')),
    );
    expect(missing, `${path}: images without a WebP source`).toEqual([]);
  }
});

test('the browser loads the WebP version', async ({ page }) => {
  await page.goto('/');
  // The hero image is eager (fetchpriority=high): no scrolling needed
  const hero = page.locator('section img[fetchpriority="high"]').first();
  await expect(hero).toBeVisible();
  await expect.poll(() => hero.evaluate((img) => img.currentSrc)).toMatch(/\.webp(\?|$)/);
});
