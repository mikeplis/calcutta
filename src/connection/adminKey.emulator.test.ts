import { afterEach, describe, expect, it } from 'vitest'
import { auctionOnAdminDevice, auctionWithDadAndMike, names, turnsTaken } from '../testing/auctions'
import { shutDownDevices, startDevice, type Device } from '../testing/devices'
import { LOTS_2026 } from '../testing/lots'
import { auctionOn, openOn } from '../testing/watching'
import { connectDevice } from './connection'

afterEach(shutDownDevices)

const notTheAdmin = { ok: false, reason: 'Only the admin can do that.' }

/** The admin's device, if the key it remembered were another auction's. */
function withAnotherKey(adminDevice: Device, adminKey: string): Device {
  const { memory } = adminDevice
  return {
    ...adminDevice,
    memory: { ...memory, getItem: (key) => memory.getItem(key)?.replaceAll(adminKey, 'another-key') ?? null },
  }
}

describe('a device that remembers a key which is not the auction’s own', () => {
  it('cannot add or remove a player or press Start, whether or not it is showing the auction', async () => {
    const { auctionId, adminKey, adminDevice, onAdminDevice } = await auctionOnAdminDevice()
    await onAdminDevice.submit({ type: 'added', name: 'Dad' })
    await onAdminDevice.submit({ type: 'added', name: 'Mike' })
    const onDevice = connectDevice(withAnotherKey(adminDevice, adminKey)).openAuction(auctionId)

    const tryEverything = async (playerId: string) => {
      expect(await onDevice.submit({ type: 'added', name: 'Grandma' })).toEqual(notTheAdmin)
      expect(await onDevice.submit({ type: 'removed', playerId })).toEqual(notTheAdmin)
      expect(await onDevice.submit({ type: 'started' })).toEqual(notTheAdmin)
    }
    const [dad] = (await auctionOn(onAdminDevice, (view) => view.auction.players.length === 2)).auction.players
    await tryEverything(dad.id)
    expect((await openOn(onDevice)).me).toMatchObject({ isAdmin: false, adminKey: null })
    await tryEverything(dad.id)

    const seen = await auctionOn(onAdminDevice)
    expect(seen.auction.stage).toBe('lobby')
    expect(names(seen)).toEqual(['Dad', 'Mike'])
  })

  it('cannot undo, or act for another player, but still takes its own player’s turn', async () => {
    const { auctionId, adminKey, adminDevice, onDadsDevice, mike } = await auctionWithDadAndMike()
    const onDevice = connectDevice(withAnotherKey(adminDevice, adminKey)).openAuction(auctionId)

    expect(await onDevice.bid(5)).toEqual({
      ok: false,
      reason: 'This device is not a player, so it has no turn to take.',
    })
    onDevice.choosePlayer(mike.id)
    expect(await onDevice.pass()).toEqual({ ok: false, reason: "It is Dad's turn, not Mike's." })
    await onDadsDevice.bid(5)
    expect(await onDevice.submit({ type: 'undone' })).toEqual(notTheAdmin)
    expect(await onDevice.bid(6)).toEqual({ ok: true })

    const seen = await auctionOn(onDadsDevice, turnsTaken(2))
    expect(seen.auction.history.at(-1)).toMatchObject({ playerId: mike.id, amount: 6, byAdmin: false })
  })
})

describe('an admin device that later opens a link with a wrong key', () => {
  it('can still start, act for every player and undo', async () => {
    const { auctionId, adminDevice, onAdminDevice } = await auctionOnAdminDevice()
    await onAdminDevice.submit({ type: 'added', name: 'Dad' })
    const onDevice = connectDevice(adminDevice).openAuction(auctionId, 'not-the-key')
    expect((await openOn(onDevice)).me.isAdmin).toBe(true)

    expect(await onDevice.submit({ type: 'added', name: 'Mike' })).toEqual({ ok: true })
    expect(await onDevice.submit({ type: 'started' })).toEqual({ ok: true })
    expect(await onDevice.bid(5)).toEqual({ ok: true })
    expect(await onDevice.submit({ type: 'undone' })).toEqual({ ok: true })
  })
})

describe('an admin device that is not showing the auction', () => {
  it('takes each player’s turn as it comes round, marked as entered by the admin', async () => {
    const { onAdminDevice, onDadsDevice, dad, mike } = await auctionWithDadAndMike()

    expect(await onAdminDevice.bid(5)).toEqual({ ok: true })
    expect(await onAdminDevice.bid(6)).toEqual({ ok: true })
    expect(await onAdminDevice.pass()).toEqual({ ok: true })

    expect(onAdminDevice.current()).toEqual({ status: 'loading' })
    const seen = await auctionOn(onDadsDevice, turnsTaken(3))
    const lotId = LOTS_2026[0]
    expect(seen.auction.history).toEqual([
      { type: 'bid', lotId, playerId: dad.id, amount: 5, byAdmin: true },
      { type: 'bid', lotId, playerId: mike.id, amount: 6, byAdmin: true },
      { type: 'passed', lotId, playerId: dad.id, byAdmin: true },
      { type: 'sold', lotId, playerId: mike.id, price: 6 },
    ])
  })
})

describe('a turn in an auction that does not exist', () => {
  it('is refused', async () => {
    const onDevice = connectDevice(startDevice()).openAuction('no-such-auction')

    expect(await onDevice.bid(5)).toEqual({ ok: false, reason: 'This auction does not exist.' })
  })
})
