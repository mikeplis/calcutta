// Simulated devices for the emulator tests (seam 2). Each device is its own
// Firebase app with its own Firestore connection, so two devices in one test
// talk to each other only through the emulator, as two phones would.

import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app'
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore'

export interface Device {
  firestore: Firestore
}

const running: FirebaseApp[] = []

function emulatorAddress(): { host: string; port: number } {
  // Set by `npm run test:emulator`, which picks the port.
  const address = process.env.FIRESTORE_EMULATOR_HOST
  if (!address) {
    throw new Error('No Firestore emulator is running. Run these tests with `npm run test:emulator`.')
  }
  const separator = address.lastIndexOf(':')
  return { host: address.slice(0, separator), port: Number(address.slice(separator + 1)) }
}

export function startDevice(): Device {
  const { host, port } = emulatorAddress()
  const app = initializeApp({ projectId: 'demo-calcutta' }, `device-${crypto.randomUUID()}`)
  running.push(app)
  const firestore = getFirestore(app)
  connectFirestoreEmulator(firestore, host, port)
  return { firestore }
}

/** Call from `afterEach`, so open listeners do not keep the test run alive. */
export async function shutDownDevices(): Promise<void> {
  await Promise.all(running.splice(0).map((app) => deleteApp(app)))
}
