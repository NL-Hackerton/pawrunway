import { defineConfig, devices } from '@playwright/test';

// E2E runs against `vite preview` of the production build (run `npm run build` first).
// /api/checkout is not served by vite preview, so each test mocks it with page.route.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  retries: 0,
  reporter: [['list'], ['./e2e/results-reporter.ts']],
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npm run preview',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
