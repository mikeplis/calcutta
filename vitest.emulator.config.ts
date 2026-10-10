import { defineConfig } from 'vitest/config'

// Seam 2: tests that need the Firestore emulator. Run them with
// `npm run test:emulator`, which starts the emulator on a free port.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.emulator.test.ts'],
    testTimeout: 15_000,
  },
})
