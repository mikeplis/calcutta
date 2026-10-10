// Stored results for the device the app is running on: the real Firebase
// project and the relay. Screens import `results` from here. Tests never
// import this file; they give `storedResults` an emulator and a saved feed.

import { firestore } from '../connection/thisDevice'
import { storedResults } from './storedResults'

export const results = storedResults({ firestore })
