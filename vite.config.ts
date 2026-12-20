/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The default test run is seam 1: pure modules, no Firebase, no browser.
// Emulator tests (seam 2) are named *.emulator.test.ts and run through
// vitest.emulator.config.ts.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // In production Firebase Hosting sends this path to the bracketFeed
      // Cloud Function. `npm run dev` has no function, so it goes straight to
      // the feed the function reads first, which answers in the same shape.
      '/api/bracket-feed': {
        target: 'https://ncaa-api.henrygd.me',
        changeOrigin: true,
        // The feed is not sent the `?fresh=` that Refresh adds for Hosting's cache.
        rewrite: (path) => path.replace('/api/bracket-feed', '/brackets/basketball-men/d1').replace(/\?.*$/, ''),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,js}'],
    exclude: ['src/**/*.emulator.test.ts'],
  },
})
