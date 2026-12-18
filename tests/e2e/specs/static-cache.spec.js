import { test, expect } from '@playwright/test';

/**
 * Static publishing (silverstripe/staticpublishqueue + silverwind-site's
 * StaticCache config): saved pages come from static-cache/ before
 * Silverstripe starts (X-Cache-Hit header); pages with forms never do.
 *
 * Needs a built cache: after seeding, the worker (docker compose up -d
 * worker) builds it within a minute. Skipped when there is none.
 */
test.beforeEach(async ({ request }) => {
  const home = await request.get('/');
  test.skip(!home.headers()['x-cache-hit'], 'no static cache built yet (start the worker, wait a minute)');
});

test('published pages are served from the static cache', async ({ request }) => {
  for (const path of ['/', '/services', '/about-us', '/services/patios-and-paving']) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    expect(response.headers()['x-cache-hit'], `${path} served from the cache`).toBeTruthy();
  }
});

test('pages with forms or opening hours are always live', async ({ request }) => {
  for (const path of ['/contact-us', '/locations', '/locations/westbrook-yard']) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.headers()['x-cache-hit'], `${path} never cached`).toBeFalsy();
  }
});

test('a POST or a query string is never answered from the cache', async ({ request }) => {
  expect((await request.get('/?utm_source=test')).headers()['x-cache-hit']).toBeFalsy();
  const post = await request.post('/', { form: { probe: '1' }, maxRedirects: 0 });
  expect(post.headers()['x-cache-hit']).toBeFalsy();
});

test('a cached page never shows the cookie banner to someone who already chose', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'CookieConsent', value: 'Necessary', url: baseURL }]);
  const response = await page.goto('/about-us');
  expect(response.headers()['x-cache-hit']).toBeTruthy();

  // The saved HTML includes the banner (it was rendered without a cookie)...
  await expect(page.locator('[x-data="cookieConsent"]')).toHaveCount(1);
  // ...but it stays hidden
  await page.waitForLoadState('load');
  await expect(page.getByRole('dialog', { name: /cookie/i })).toBeHidden();
});
