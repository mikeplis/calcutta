// Runs the emulator tests (seam 2) against a Firestore emulator started just
// for this run.
//
// Several agents run this at once from different worktrees, so nothing here
// uses a fixed port. Every emulator port is picked free at start-up, unless
// FIRESTORE_EMULATOR_PORT pins the Firestore one. The emulator config is
// written to a temporary directory, so the run leaves nothing in the repo and
// never touches the real Firebase project (the `demo-` project id keeps the
// CLI offline).
//
// Extra arguments go to vitest: `npm run test:emulator -- src/connection`.

import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { EMULATOR_PROJECT_ID } from '../src/connection/firebaseProject.ts'

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)))

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const address = server.address()
      if (address === null || typeof address === 'string') {
        reject(new Error('Could not pick a free port'))
        return
      }
      server.close(() => resolve(address.port))
    })
  })
}

function pinnedPort(): number | undefined {
  const value = process.env.FIRESTORE_EMULATOR_PORT
  if (value === undefined || value === '') return undefined
  const port = Number(value)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`FIRESTORE_EMULATOR_PORT is not a port number: ${value}`)
  }
  return port
}

const firestorePort = pinnedPort() ?? (await freePort())
const [websocketPort, hubPort, loggingPort] = await Promise.all([freePort(), freePort(), freePort()])

const configDir = mkdtempSync(join(tmpdir(), 'calcutta-emulator-'))
const configPath = join(configDir, 'firebase.json')
writeFileSync(
  configPath,
  JSON.stringify({
    emulators: {
      firestore: { host: '127.0.0.1', port: firestorePort, websocketPort },
      hub: { host: '127.0.0.1', port: hubPort },
      logging: { host: '127.0.0.1', port: loggingPort },
      ui: { enabled: false },
      singleProjectMode: true,
    },
  }),
)

const vitest = [
  JSON.stringify(join(repoRoot, 'node_modules', '.bin', 'vitest')),
  'run',
  '--root',
  JSON.stringify(repoRoot),
  '--config',
  JSON.stringify(join(repoRoot, 'vitest.emulator.config.ts')),
  ...process.argv.slice(2).map((argument) => JSON.stringify(argument)),
].join(' ')

const firebase = spawn(
  join(repoRoot, 'node_modules', '.bin', 'firebase'),
  ['emulators:exec', '--only', 'firestore', '--project', EMULATOR_PROJECT_ID, '--config', configPath, vitest],
  // The emulator writes its debug logs to the working directory.
  { cwd: configDir, stdio: 'inherit' },
)

const exitCode = await new Promise<number>((resolve) => {
  firebase.once('error', (error) => {
    console.error(error)
    resolve(1)
  })
  firebase.once('exit', (code) => resolve(code ?? 1))
})

rmSync(configDir, { recursive: true, force: true })
process.exit(exitCode)
