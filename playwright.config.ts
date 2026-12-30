import { defineConfig, devices } from '@playwright/test';

const isCI = Boolean(process.env['CI']);

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: isCI,
  reporter: 'list',
  // Several browsers at once can starve the databases on a small machine.
  workers: 1,
  timeout: 60_000,
  use: { baseURL: 'http://localhost:5173', trace: 'retain-on-failure' },
  projects: [
    {
      name: 'chrome',
      // Locally this uses the installed Chrome; CI installs Playwright's own Chromium.
      use: { ...devices['Desktop Chrome'], ...(isCI ? {} : { channel: 'chrome' }) },
    },
  ],
  webServer: {
    command: 'pnpm dev',
    url: 'http://localhost:5173/health/ready',
    reuseExistingServer: !isCI,
    timeout: 120_000,
  },
});
