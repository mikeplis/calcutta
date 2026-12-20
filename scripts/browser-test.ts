import { join } from 'node:path'
import { freePort, quoted, repoRoot, withFirestoreEmulator } from './firestoreEmulator.ts'

const port = await freePort()
const command = [process.execPath, join(repoRoot, 'scripts', 'run-browser.ts')].map(quoted).join(' ')
process.exitCode = await withFirestoreEmulator(port, command, {
  VITE_FIRESTORE_EMULATOR_HOST: `127.0.0.1:${port}`,
  BROWSER_TEST_ARGS: JSON.stringify(process.argv.slice(2)),
})
