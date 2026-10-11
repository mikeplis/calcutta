// Simulated devices for the emulator tests (seam 2). Each device is its own
// Firebase app with its own Firestore connection and its own memory, so two
// devices in one test talk to each other only through the emulator, as two
// phones would.
//
// Pass a device to `connectDevice` to get its auction connection. Connecting
// the same device again is a reload: the memory is kept. A new device has an
// empty memory.

import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app'
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore'
import { blankMemory, type DeviceMemory } from '../connection/deviceMemory'
import { EMULATOR_PROJECT_ID, emulatorAt } from '../connection/firebaseProject'

export interface Device {
  firestore: Firestore
  memory: DeviceMemory
  /** The time on this device, for a test that sets it. Left out, it is the real time. */
  now?: () => number
}

const running: FirebaseApp[] = []

function emulatorAddress(): { host: string; port: number } {
  // Set by `npm run test:emulator`, which picks the port.
  const address = emulatorAt(process.env.FIRESTORE_EMULATOR_HOST ?? '')
  if (address === null) {
    throw new Error('No Firestore emulator is running. Run these tests with `npm run test:emulator`.')
  }
  return address
}

export function startDevice(): Device {
  const { host, port } = emulatorAddress()
  const app = initializeApp({ projectId: EMULATOR_PROJECT_ID }, `device-${crypto.randomUUID()}`)
  running.push(app)
  const firestore = getFirestore(app)
  connectFirestoreEmulator(firestore, host, port)
  return { firestore, memory: blankMemory() }
}

/** Call from `afterEach`, so open listeners do not keep the test run alive. */
export async function shutDownDevices(): Promise<void> {
  await Promise.all(running.splice(0).map((app) => deleteApp(app)))
}
