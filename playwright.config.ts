import { defineConfig, devices } from '@playwright/test';

// Layout tests run against the production build, because that is what ships.
// See docs/adr/0008-browser-layout-tests.md.
const port = 4173;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${port}/poker-clock/`,
    ...devices['Desktop Chrome'],
  },
  webServer: {
    command: `npm run build && npx vite preview --port ${port} --strictPort`,
    url: `http://localhost:${port}/poker-clock/`,
    reuseExistingServer: !process.env.CI,
  },
});
