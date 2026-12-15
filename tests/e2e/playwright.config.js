import { defineConfig, devices } from '@playwright/test';

/**
 * Runs against a site seeded with the demo content:
 *   docker exec silverstripe_web vendor/bin/sake tasks:seed-demo-site --reset
 *
 * BASE_URL defaults to the docker-compose site. Screenshots are compared
 * with the committed baselines in specs/*-snapshots; refresh them after an
 * intended visual change with `npm run update-snapshots`.
 *
 * `npm test` runs inside the official Playwright image (mcr.microsoft.com/
 * playwright, same version as @playwright/test), as CI does: fonts and
 * rendering then match the baselines, and the host needs no browser
 * libraries. `npm run test:local` uses a locally installed browser.
 */
export default defineConfig({
  testDir: './specs',
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:8080',
    // Swiper skips autoplay and CSS transitions settle: steadier screenshots
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, animations: 'disabled' },
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    { name: 'tablet', use: { ...devices['Desktop Chrome'], viewport: { width: 820, height: 1180 } } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
});
