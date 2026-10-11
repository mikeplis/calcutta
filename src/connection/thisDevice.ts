// The auction connection for the device the app is running on: the real
// Firebase project and the browser's own storage. The screens import
// `connection` from here, and `results/thisDevice.ts` shares its `firestore`.
// Nothing else imports this file. Tests connect simulated devices to the
// emulator instead.

import { initializeApp } from 'firebase/app'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { connectDevice } from './connection'
import { blankMemory, type DeviceMemory } from './deviceMemory'
import { EMULATOR_PROJECT_ID, emulatorAt, firebaseConfig } from './firebaseProject'

// Set VITE_FIRESTORE_EMULATOR_HOST (for example `127.0.0.1:8080`) to run the
// app against a local Firestore emulator and leave the real project alone.
const emulator: string | undefined = import.meta.env.VITE_FIRESTORE_EMULATOR_HOST

function firestoreForThisDevice() {
  if (!emulator) return getFirestore(initializeApp(firebaseConfig))
  const address = emulatorAt(emulator)
  if (address === null) throw new Error(`VITE_FIRESTORE_EMULATOR_HOST must be host:port, not "${emulator}".`)
  const firestore = getFirestore(initializeApp({ projectId: EMULATOR_PROJECT_ID }))
  connectFirestoreEmulator(firestore, address.host, address.port)
  return firestore
}

function memoryOfThisDevice(): DeviceMemory {
  // Some browsers refuse storage in private windows. The device then
  // remembers only until the page is reloaded, and is asked who it is again.
  try {
    window.localStorage.setItem('calcutta.check', '1')
    return window.localStorage
  } catch {
    return blankMemory()
  }
}

/** The database this device talks to. Stored results share it with the connection. */
export const firestore = firestoreForThisDevice()

export const connection = connectDevice({ firestore, memory: memoryOfThisDevice() })
