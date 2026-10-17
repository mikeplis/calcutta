// Runs the app against a local Firestore emulator instead of the real Firebase
// project: starts the emulator, runs the Vite dev server pointed at it, and
// stops the emulator when the dev server stops.
//
// The emulator listens on 127.0.0.1:8080, the address the README's
// `fill-auction` examples use, unless FIRESTORE_EMULATOR_PORT says otherwise.
// Its auctions are gone when it stops.
//
// Extra arguments go to vite: `npm run dev:emulator -- --host`.

import { join } from 'node:path'
import { pinnedPort, quoted, repoRoot, withFirestoreEmulator } from './firestoreEmulator.ts'

const port = pinnedPort() ?? 8080

const vite = [
  quoted(join(repoRoot, 'node_modules', '.bin', 'vite')),
  quoted(repoRoot),
  ...process.argv.slice(2).map(quoted),
].join(' ')

console.log(`Firestore emulator at 127.0.0.1:${port}. Nothing here reaches the real Firebase project.`)
process.exit(await withFirestoreEmulator(port, vite, { VITE_FIRESTORE_EMULATOR_HOST: `127.0.0.1:${port}` }))
