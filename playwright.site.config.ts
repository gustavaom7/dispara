import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/site',
  outputDir: 'test-results/site',
  reporter: 'list',
  forbidOnly: !!process.env.CI,
  use: { trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 850 } } },
    { name: 'celular', use: { ...devices['Pixel 7'], viewport: { width: 320, height: 780 } } },
  ],
});
