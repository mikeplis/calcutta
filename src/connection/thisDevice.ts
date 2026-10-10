// The auction connection for the device the app is running on: the real
// Firebase project and the browser's own storage. The screens import
// `connection` from here. Tests never import this file; they connect
// simulated devices to the emulator instead.

import { initializeApp } from 'firebase/app'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { connectDevice } from './connection'
import { blankMemory, type DeviceMemory } from './deviceMemory'

const firebaseConfig = {
  apiKey: 'AIzaSyB40xC5ARiUUbRUIwT2Fiwmp3b7RkgUKuA',
  authDomain: 'calcutta2-ecac7.firebaseapp.com',
  projectId: 'calcutta2-ecac7',
  storageBucket: 'calcutta2-ecac7.firebasestorage.app',
  messagingSenderId: '520773377994',
  appId: '1:520773377994:web:510ce242ff0f3d8a4c7933',
}

// Set VITE_FIRESTORE_EMULATOR_HOST (for example `127.0.0.1:8080`) to run the
// app against a local Firestore emulator and leave the real project alone.
const emulator: string | undefined = import.meta.env.VITE_FIRESTORE_EMULATOR_HOST

function firestoreForThisDevice() {
  if (!emulator) return getFirestore(initializeApp(firebaseConfig))
  const firestore = getFirestore(initializeApp({ projectId: 'demo-calcutta' }))
  const separator = emulator.lastIndexOf(':')
  connectFirestoreEmulator(firestore, emulator.slice(0, separator), Number(emulator.slice(separator + 1)))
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
