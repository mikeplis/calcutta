// Which Firebase project the app talks to. The app's own device reads this
// (thisDevice.ts), and so does the script that fills an auction.

/** The real project. Auctions written here are seen by everyone using the deployed app. */
export const firebaseConfig = {
  apiKey: 'AIzaSyB40xC5ARiUUbRUIwT2Fiwmp3b7RkgUKuA',
  authDomain: 'calcutta2-ecac7.firebaseapp.com',
  projectId: 'calcutta2-ecac7',
  storageBucket: 'calcutta2-ecac7.firebasestorage.app',
  messagingSenderId: '520773377994',
  appId: '1:520773377994:web:510ce242ff0f3d8a4c7933',
}

/** The project a local Firestore emulator is used under. The `demo-` prefix keeps it off the network. */
export const EMULATOR_PROJECT_ID = 'demo-calcutta'

/**
 * The host and port in an emulator address such as `127.0.0.1:8080`, or null
 * if it is not a host and a port.
 */
export function emulatorAt(address: string): { host: string; port: number } | null {
  const separator = address.lastIndexOf(':')
  const port = Number(address.slice(separator + 1))
  if (separator < 1 || !Number.isInteger(port) || port < 1 || port > 65535) return null
  return { host: address.slice(0, separator), port }
}
