// Starts a Firestore emulator, runs one command against it, and stops it.
//
// The emulator config is written to a temporary directory, so a run leaves
// nothing in the repo and never touches the real Firebase project (the `demo-`
// project id keeps the CLI offline). Every port but the Firestore one is picked
// free at start-up, so several emulators can run at once.

import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { EMULATOR_PROJECT_ID } from '../src/connection/firebaseProject.ts'

export const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)))

export function freePort(): Promise<number> {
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

/** The port FIRESTORE_EMULATOR_PORT pins the emulator to, if it is set. */
export function pinnedPort(): number | undefined {
  const value = process.env.FIRESTORE_EMULATOR_PORT
  if (value === undefined || value === '') return undefined
  const port = Number(value)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`FIRESTORE_EMULATOR_PORT is not a port number: ${value}`)
  }
  return port
}

/** One word of a shell command, quoted. */
export function quoted(word: string): string {
  return JSON.stringify(word)
}

/**
 * Runs `command` with a Firestore emulator listening on `firestorePort`, and
 * gives the command's exit code once the emulator has stopped.
 */
export async function withFirestoreEmulator(
  firestorePort: number,
  command: string,
  env: NodeJS.ProcessEnv = {},
): Promise<number> {
  const [websocketPort, hubPort, loggingPort] = await Promise.all([freePort(), freePort(), freePort()])

  const configDir = mkdtempSync(join(tmpdir(), 'calcutta-emulator-'))
  const configPath = join(configDir, 'firebase.json')
  writeFileSync(
    configPath,
    JSON.stringify({
      // The rules the real project runs, so a run here proves the app fits them.
      firestore: { rules: join(repoRoot, 'firestore.rules') },
      emulators: {
        firestore: { host: '127.0.0.1', port: firestorePort, websocketPort },
        hub: { host: '127.0.0.1', port: hubPort },
        logging: { host: '127.0.0.1', port: loggingPort },
        ui: { enabled: false },
        singleProjectMode: true,
      },
    }),
  )

  const firebase = spawn(
    join(repoRoot, 'node_modules', '.bin', 'firebase'),
    ['emulators:exec', '--only', 'firestore', '--project', EMULATOR_PROJECT_ID, '--config', configPath, command],
    // The emulator writes its debug logs to the working directory.
    { cwd: configDir, stdio: 'inherit', env: { ...process.env, ...env } },
  )

  const exitCode = await new Promise<number>((resolve) => {
    firebase.once('error', (error) => {
      console.error(error)
      resolve(1)
    })
    firebase.once('exit', (code) => resolve(code ?? 1))
  })

  rmSync(configDir, { recursive: true, force: true })
  return exitCode
}
