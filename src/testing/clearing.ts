import { EMULATOR_PROJECT_ID } from '../connection/firebaseProject'

/**
 * Deletes one document from the emulator, as the developer would from the
 * Firebase console. The app's own rules let no device delete anything, so this
 * goes round them the way the console does.
 */
export async function clearDocument(path: string): Promise<void> {
  const address = process.env.FIRESTORE_EMULATOR_HOST ?? ''
  const response = await fetch(
    `http://${address}/v1/projects/${EMULATOR_PROJECT_ID}/databases/(default)/documents/${path}`,
    { method: 'DELETE', headers: { Authorization: 'Bearer owner' } },
  )
  if (!response.ok) throw new Error(`Could not clear ${path}: ${response.status}`)
}
