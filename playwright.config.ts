import { defineConfig } from '@playwright/test'

const baseURL = process.env.BROWSER_TEST_URL
if (!baseURL || !/^http:\/\/127\.0\.0\.1:\d+$/.test(baseURL) || !process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error('Run npm run test:browser to start the isolated app and emulator.')
}

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results/' + new URL(baseURL).port,
  timeout: 240_000,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: { baseURL, trace: 'retain-on-failure', actionTimeout: 10_000, serviceWorkers: 'block' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' }, testMatch: 'smoke.spec.ts' },
  ],
})
