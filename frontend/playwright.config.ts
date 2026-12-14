import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const executablePath =
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ??
  (process.platform === 'win32' && existsSync(chrome) ? chrome : undefined);

export default defineConfig({
  testDir: './tests',
  testIgnore: '**/api-errors/**',
  outputDir: './test-results/e2e',
  timeout: 25_000,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL: 'http://127.0.0.1:5175',
    viewport: { width: 1440, height: 1000 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], launchOptions: { executablePath } },
    },
  ],
  webServer: {
    command: process.env.PLAYWRIGHT_USE_BUILD
      ? 'npm run preview -- --host 127.0.0.1 --port 5175 --strictPort'
      : 'npm run dev -- --host 127.0.0.1 --port 5175 --strictPort',
    url: 'http://127.0.0.1:5175',
    env: { VITE_USE_MOCK_API: 'true' },
    reuseExistingServer: !process.env.CI,
  },
});
