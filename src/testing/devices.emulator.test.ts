import { doc, onSnapshot, setDoc } from 'firebase/firestore'
import { afterEach, describe, expect, it } from 'vitest'
import { shutDownDevices, startDevice } from './devices'

afterEach(shutDownDevices)

describe('two devices sharing the Firestore emulator', () => {
  it('lets one device see a value the other wrote', async () => {
    const writer = startDevice()
    const reader = startDevice()
    // The rules let a device write only where the app does.
    const path = `auctions/${crypto.randomUUID()}`

    const received = new Promise<unknown>((resolve, reject) => {
      onSnapshot(
        doc(reader.firestore, path),
        (snapshot) => {
          if (snapshot.exists()) resolve(snapshot.data())
        },
        reject,
      )
    })

    await setDoc(doc(writer.firestore, path), { greeting: 'hello from the other device' })

    expect(await received).toEqual({ greeting: 'hello from the other device' })
  })
})
