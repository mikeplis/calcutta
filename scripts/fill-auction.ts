// Makes a complete auction, with players in it and every lot sold, and prints
// its auction link and admin link. It is for checking the results page and
// the leaderboard without bidding by hand.
//
//   npm run fill-auction -- <players> <year> --emulator 127.0.0.1:8080
//   npm run fill-auction -- <players> <year> --real-project
//
// It must be told where to write. `--emulator <host:port>` writes to a local
// Firestore emulator, and so does FIRESTORE_EMULATOR_HOST or
// VITE_FIRESTORE_EMULATOR_HOST in the environment. `--real-project` writes to
// the real Firebase project, where the auction stays for good. With neither,
// it stops without writing anything.
//
// The auction is built by submitting ordinary actions through the auction
// connection (src/filling/fillAuction.ts), so the rules judge every one.
// The connection is app code that needs Vite to load it, so this starts Vite
// to import it. Nothing is served.

import { connect } from 'node:net'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { deleteApp, initializeApp } from 'firebase/app'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { createServer } from 'vite'
import { blankMemory } from '../src/connection/deviceMemory.ts'
import { EMULATOR_PROJECT_ID, firebaseConfig } from '../src/connection/firebaseProject.ts'
import { adminLink, auctionLink } from '../src/connection/links.ts'

const USAGE = `Usage: npm run fill-auction -- <players> <year> (--emulator <host:port> | --real-project) [options]

  <players>               How many players to put in the auction, 2 or more.
  <year>                  The tournament year. It needs a bracket in src/bracket/years.

  --emulator <host:port>  Write to the Firestore emulator at this address. Without it, the
                          address is read from FIRESTORE_EMULATOR_HOST or
                          VITE_FIRESTORE_EMULATOR_HOST.
  --real-project          Write to the real Firebase project (${firebaseConfig.projectId}) instead.
  --origin <url>          Where the app is served, for the links. Default: http://localhost:5173
                          for the emulator, https://calcutta-bid.web.app for the real project.
  --seed <number>         A different seed gives different prices and owners. Default: 1.`

const DEV_ORIGIN = 'http://localhost:5173'
const DEPLOYED_ORIGIN = 'https://calcutta-bid.web.app'

function stop(message: string): never {
  console.error(`${message}\n\n${USAGE}`)
  process.exit(1)
}

function options() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        emulator: { type: 'string' },
        'real-project': { type: 'boolean', default: false },
        origin: { type: 'string' },
        seed: { type: 'string', default: '1' },
        help: { type: 'boolean', short: 'h', default: false },
      },
    })
  } catch (error) {
    stop(error instanceof Error ? error.message : String(error))
  }
}

/** Whether anything is listening at `host:port`. The Firestore client would wait for ever if not. */
function isListening(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host, port })
    const answer = (listening: boolean) => {
      socket.destroy()
      resolve(listening)
    }
    socket.setTimeout(3000, () => answer(false))
    socket.once('connect', () => answer(true))
    socket.once('error', () => answer(false))
  })
}

const { values, positionals } = options()
if (values.help) {
  console.log(USAGE)
  process.exit(0)
}

if (positionals.length !== 2) stop('Give the number of players and the tournament year.')
const [players, tournamentYear] = positionals.map(Number)
if (!Number.isInteger(players) || players < 2) stop(`The number of players must be 2 or more, not "${positionals[0]}".`)
if (!Number.isInteger(tournamentYear)) stop(`The tournament year must be a year, not "${positionals[1]}".`)
const seed = Number(values.seed)
if (!Number.isInteger(seed)) stop(`The seed must be a whole number, not "${values.seed}".`)

const realProject = values['real-project']
if (realProject && values.emulator !== undefined) stop('Choose one of --emulator and --real-project, not both.')
const emulatorAddress = realProject
  ? undefined
  : values.emulator || process.env.FIRESTORE_EMULATOR_HOST || process.env.VITE_FIRESTORE_EMULATOR_HOST
if (!realProject && emulatorAddress === undefined) {
  stop('Say where to write: --emulator <host:port> for a local emulator, or --real-project for the real one.')
}

// Decided before anything is connected, and the only place that chooses the real project.
const app = initializeApp(realProject ? firebaseConfig : { projectId: EMULATOR_PROJECT_ID }, 'fill-auction')
const firestore = getFirestore(app)
if (emulatorAddress !== undefined) {
  const separator = emulatorAddress.lastIndexOf(':')
  const host = emulatorAddress.slice(0, separator)
  const port = Number(emulatorAddress.slice(separator + 1))
  if (separator < 1 || !Number.isInteger(port) || port < 1 || port > 65535) {
    stop(`The emulator address must be host:port, not "${emulatorAddress}".`)
  }
  if (!(await isListening(host, port))) {
    console.error(`No Firestore emulator is listening at ${emulatorAddress}. Start one, or check the address.`)
    process.exit(1)
  }
  connectFirestoreEmulator(firestore, host, port)
  console.log(`Writing to the Firestore emulator at ${emulatorAddress} (project ${EMULATOR_PROJECT_ID}).`)
} else {
  console.log(`Writing to the REAL Firebase project ${firebaseConfig.projectId}. The auction will stay there.`)
}

const vite = await createServer({
  root: dirname(dirname(fileURLToPath(import.meta.url))),
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
})

let exitCode = 0
try {
  const { connectDevice } = (await vite.ssrLoadModule(
    '/src/connection/connection.ts',
  )) as typeof import('../src/connection/connection.ts')
  const { fillAuction } = (await vite.ssrLoadModule(
    '/src/filling/fillAuction.ts',
  )) as typeof import('../src/filling/fillAuction.ts')

  const connection = connectDevice({ firestore, memory: blankMemory() })
  const filled = await fillAuction(connection, { players, tournamentYear, seed }, (done, of) => {
    if (process.stdout.isTTY) process.stdout.write(`\rSubmitted ${done} of ${of} actions`)
  })
  if (process.stdout.isTTY) process.stdout.write('\n')

  const origin = (values.origin ?? (realProject ? DEPLOYED_ORIGIN : DEV_ORIGIN)).replace(/\/+$/, '')
  console.log(`Filled an auction of ${players} players for ${tournamentYear} with ${filled.actions} actions.`)
  console.log(`Auction link: ${auctionLink(origin, filled.auctionId)}`)
  console.log(`Admin link:   ${adminLink(origin, filled.auctionId, filled.adminKey)}`)
  if (!realProject) {
    console.log(`The app shows it when run against the same emulator: VITE_FIRESTORE_EMULATOR_HOST=${emulatorAddress} npm run dev`)
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  exitCode = 1
} finally {
  await vite.close()
  await deleteApp(app)
}
process.exit(exitCode)
