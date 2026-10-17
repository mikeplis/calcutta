// Runs the emulator tests (seam 2) against a Firestore emulator started just
// for this run.
//
// Several agents run this at once from different worktrees, so nothing here
// uses a fixed port. The Firestore port is picked free at start-up, unless
// FIRESTORE_EMULATOR_PORT pins it.
//
// Extra arguments go to vitest: `npm run test:emulator -- src/connection`.

import { join } from 'node:path'
import { freePort, pinnedPort, quoted, repoRoot, withFirestoreEmulator } from './firestoreEmulator.ts'

const vitest = [
  quoted(join(repoRoot, 'node_modules', '.bin', 'vitest')),
  'run',
  '--root',
  quoted(repoRoot),
  '--config',
  quoted(join(repoRoot, 'vitest.emulator.config.ts')),
  ...process.argv.slice(2).map(quoted),
].join(' ')

process.exit(await withFirestoreEmulator(pinnedPort() ?? (await freePort()), vitest))
