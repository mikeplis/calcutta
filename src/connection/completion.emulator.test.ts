import { afterEach, describe, expect, it } from 'vitest'
import { bracketFor } from '../bracket/bracket'
import { shutDownDevices, startDevice } from '../testing/devices'
import { auctionOn } from '../testing/watching'
import { connectDevice, type OpenView } from './connection'

afterEach(shutDownDevices)

const lots2026 = bracketFor(2026)?.lots.map((lot) => lot.id) ?? []

const isComplete = (view: OpenView) => view.auction.stage === 'complete'

/** A started auction of the 2026 lots with Dad then Mike in the rotation, each on a device of their own. */
async function auctionWithDadAndMike(startingBalance: number) {
  const admin = connectDevice(startDevice())
  const created = await admin.createAuction({ name: 'Plis family', startingBalance, tournamentYear: 2026 })
  if (!created.ok) throw new Error(created.reason)
  const { auctionId } = created
  const onAdminDevice = admin.openAuction(auctionId)
  const onDadsDevice = connectDevice(startDevice()).openAuction(auctionId)
  const onMikesDevice = connectDevice(startDevice()).openAuction(auctionId)
  await onDadsDevice.join('Dad')
  await onMikesDevice.join('Mike')
  await onAdminDevice.submit({ type: 'started' })
  const [dad, mike] = (await auctionOn(onAdminDevice, (view) => view.auction.stage === 'bidding')).auction.players
  return { auctionId, onAdminDevice, onDadsDevice, onMikesDevice, dad, mike }
}

describe('the last lot selling', () => {
  it('moves every device to the complete auction, with every lot sold', async () => {
    const { onAdminDevice, onDadsDevice, onMikesDevice, dad, mike } = await auctionWithDadAndMike(100)

    // Dad opens every lot for $1 and Mike lets him have it.
    for (const lotId of lots2026) {
      // Until the last pass, every device is still on the auction page.
      const before = await auctionOn(onMikesDevice, (view) => view.auction.bidding?.lotId === lotId)
      expect(before.auction.stage).toBe('bidding')
      expect(await onDadsDevice.submit({ type: 'bid', playerId: dad.id, amount: 1, byAdmin: false })).toEqual({
        ok: true,
      })
      expect(await onMikesDevice.submit({ type: 'passed', playerId: mike.id, byAdmin: false })).toEqual({ ok: true })
    }

    const seenByAdmin = await auctionOn(onAdminDevice, isComplete)
    expect(seenByAdmin.auction.bidding).toBeNull()
    expect(seenByAdmin.auction.sold.map((sold) => sold.lotId)).toEqual(lots2026)
    expect(seenByAdmin.auction.players.map((player) => [player.name, player.balance, player.lots.length])).toEqual([
      ['Dad', 100 - lots2026.length, lots2026.length],
      ['Mike', 100, 0],
    ])
    for (const device of [onDadsDevice, onMikesDevice]) {
      expect((await auctionOn(device, isComplete)).auction).toEqual(seenByAdmin.auction)
    }
    // Each device is still who it was.
    expect((await auctionOn(onDadsDevice, isComplete)).me.player?.name).toBe('Dad')
    expect((await auctionOn(onMikesDevice, isComplete)).me.player?.name).toBe('Mike')
    expect(seenByAdmin.me.isAdmin).toBe(true)
  }, 60_000)
})

describe('a complete auction that ran out of money before it ran out of lots', () => {
  /** Dad and Mike have $1 each. Each buys one lot and then nobody can open the third. */
  async function auctionEndedEarly() {
    const table = await auctionWithDadAndMike(1)
    await table.onDadsDevice.submit({ type: 'bid', playerId: table.dad.id, amount: 1, byAdmin: false })
    await table.onMikesDevice.submit({ type: 'bid', playerId: table.mike.id, amount: 1, byAdmin: false })
    return table
  }

  it('is complete on every device with the rest of the lots unsold', async () => {
    const { onAdminDevice, onDadsDevice, onMikesDevice, dad, mike } = await auctionEndedEarly()

    for (const device of [onAdminDevice, onDadsDevice, onMikesDevice]) {
      const seen = await auctionOn(device, isComplete)
      expect(seen.auction.sold).toEqual([
        { lotId: lots2026[0], playerId: dad.id, price: 1 },
        { lotId: lots2026[1], playerId: mike.id, price: 1 },
      ])
    }
  })

  it('shows a visitor with no memory of the auction the same outcome, as nobody', async () => {
    const { auctionId, onAdminDevice } = await auctionEndedEarly()
    const seenByAdmin = await auctionOn(onAdminDevice, isComplete)

    const onVisitorsDevice = connectDevice(startDevice()).openAuction(auctionId)

    const seen = await auctionOn(onVisitorsDevice)
    expect(seen.auction).toEqual(seenByAdmin.auction)
    expect(seen.me).toEqual({ player: null, isSpectator: false, isAdmin: false, adminKey: null })
  })

  it('refuses a bid, so the outcome stays as it is', async () => {
    const { onDadsDevice, dad } = await auctionEndedEarly()
    await auctionOn(onDadsDevice, isComplete)

    expect(await onDadsDevice.submit({ type: 'bid', playerId: dad.id, amount: 1, byAdmin: false })).toEqual({
      ok: false,
      reason: 'The auction is complete.',
    })
  })

  it('leaves the finished auction at its link when the admin creates another', async () => {
    const adminsDevice = startDevice()
    const admin = connectDevice(adminsDevice)
    const first = await admin.createAuction({ name: 'Plis family', startingBalance: 1, tournamentYear: 2026 })
    if (!first.ok) throw new Error(first.reason)
    const onAdminDevice = admin.openAuction(first.auctionId)
    await onAdminDevice.submit({ type: 'added', name: 'Dad' })
    await onAdminDevice.submit({ type: 'added', name: 'Mike' })
    await onAdminDevice.submit({ type: 'started' })
    const [dad, mike] = (await auctionOn(onAdminDevice, (view) => view.auction.stage === 'bidding')).auction.players
    await onAdminDevice.submit({ type: 'bid', playerId: dad.id, amount: 1, byAdmin: true })
    await onAdminDevice.submit({ type: 'bid', playerId: mike.id, amount: 1, byAdmin: true })
    const finished = await auctionOn(onAdminDevice, isComplete)

    const second = await admin.createAuction({ name: 'Work pool', startingBalance: 100, tournamentYear: 2026 })
    if (!second.ok) throw new Error(second.reason)

    expect(second.auctionId).not.toBe(first.auctionId)
    expect((await auctionOn(admin.openAuction(second.auctionId))).auction).toMatchObject({
      name: 'Work pool',
      stage: 'lobby',
    })
    // The old link still shows the finished auction, on this device and any other.
    const onAnotherDevice = connectDevice(startDevice()).openAuction(first.auctionId)
    expect((await auctionOn(onAnotherDevice)).auction).toEqual(finished.auction)
    expect(admin.recentAuctions().map((recent) => recent.name)).toEqual(['Work pool', 'Plis family'])
  })
})
