import { defineConfig, devices } from '@playwright/test';

/**
 * Tests run against the built site. SITE_URL points them at a running
 * container, which also tests nginx and the content security policy.
 */
const url = process.env.SITE_URL ?? 'http://127.0.0.1:4321';

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: url },
  webServer: process.env.SITE_URL ? undefined : { command: 'pnpm preview --port 4321 --host 127.0.0.1', url },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } } },
  ],
});
