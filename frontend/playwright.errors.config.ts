import { defineConfig } from '@playwright/test';
import baseConfig from './playwright.config';

// Exercise the real Axios adapters while Playwright supplies deterministic HTTP responses.
export default defineConfig({
  ...baseConfig,
  testDir: './tests/api-errors',
  testIgnore: [],
  outputDir: './test-results/api-errors',
  use: { ...baseConfig.use, baseURL: 'http://127.0.0.1:5176' },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5176 --strictPort',
    url: 'http://127.0.0.1:5176',
    reuseExistingServer: false,
    env: {
      VITE_USE_MOCK_API: 'false',
      VITE_API_BASE_URL: '/api',
      VITE_API_URL: '/api',
    },
  },
});
