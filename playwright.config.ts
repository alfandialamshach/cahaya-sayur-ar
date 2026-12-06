import { defineConfig, devices } from '@playwright/test';

// Tes browser (E2E). Memakai Google Chrome yang terpasang (channel 'chrome'), jadi tidak perlu `playwright install`.
// Satu worker saja: next dev + Chrome cukup berat di RAM.
// E2E_BASE_URL bisa diarahkan ke server lain; tanpa itu `npm run dev` dijalankan otomatis (atau dipakai bila sudah jalan).
const baseURL = process.env.E2E_BASE_URL || 'http://localhost:3000';

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    channel: 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'mobile-360',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 360, height: 780 } },
    },
    {
      name: 'tablet-768',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 768, height: 1024 } },
    },
    {
      name: 'desktop-1280',
      use: { ...devices['Desktop Chrome'], channel: 'chrome', viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: 'npm run dev', url: baseURL, reuseExistingServer: true, timeout: 180_000 },
});
