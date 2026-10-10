/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The default test run is seam 1: pure modules, no Firebase, no browser.
// Emulator tests (seam 2) are named *.emulator.test.ts and run through
// vitest.emulator.config.ts.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    exclude: ['src/**/*.emulator.test.ts'],
  },
})
