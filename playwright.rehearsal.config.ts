import { defineConfig } from '@playwright/test'
import browser from './playwright.config'

export default defineConfig({
  ...browser,
  projects: [{ name: 'rehearsal', use: { browserName: 'chromium' }, testMatch: '**/*.rehearsal.ts' }],
})
