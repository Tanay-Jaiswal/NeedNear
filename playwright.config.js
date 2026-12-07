import { defineConfig } from '@playwright/test';

// End-to-end test of the demo path, in local mode (no Supabase needed).
// First time: npx playwright install chromium
// Run: npm run test:e2e
export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL: 'http://localhost:4173',
    // Optional: use an installed Chrome instead of Playwright's download.
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4173',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    // Force local mode even if .env has Supabase keys.
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
  },
});
