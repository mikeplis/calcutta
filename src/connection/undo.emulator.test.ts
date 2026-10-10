import { afterEach, describe, expect, it } from 'vitest'
import { bracketFor } from '../bracket/bracket'
import { shutDownDevices, startDevice } from '../testing/devices'
import { auctionOn } from '../testing/watching'
import { connectDevice, type OpenView } from './connection'

afterEach(shutDownDevices)

const lots2026 = bracketFor(2026)?.lots.map((lot) => lot.id) ?? []

/**
 * A started auction with Dad then Mike in the rotation, each on a device of
 * their own, a spectator's device, and the device the admin created it on.
 */
async function auctionWithDadAndMike(startingBalance = 100) {
  const adminDevice = startDevice()
  const created = await connectDevice(adminDevice).createAuction({
    name: 'Plis family',
    startingBalance,
    tournamentYear: 2026,
  })
  if (!created.ok) throw new Error(created.reason)
  const { auctionId, adminKey } = created
  const onAdminDevice = connectDevice(adminDevice).openAuction(auctionId)
  const onDadsDevice = connectDevice(startDevice()).openAuction(auctionId)
  const onMikesDevice = connectDevice(startDevice()).openAuction(auctionId)
  const onSpectatorsDevice = connectDevice(startDevice()).openAuction(auctionId)
  await onDadsDevice.join('Dad')
  await onMikesDevice.join('Mike')
  await onAdminDevice.submit({ type: 'started' })
  const [dad, mike] = (await auctionOn(onAdminDevice, (view) => view.auction.stage === 'bidding')).auction.players
  await auctionOn(onSpectatorsDevice)
  onSpectatorsDevice.watch()
  return { auctionId, adminKey, adminDevice, onAdminDevice, onDadsDevice, onMikesDevice, onSpectatorsDevice, dad, mike }
}

/** True of a device that has seen an undo of a bid of `amount`. */
const undidBidOf = (amount: number) => (view: OpenView) => {
  const undone = view.auction.lastUndone?.action
  return undone?.type === 'bid' && undone.amount === amount
}

/** True of a device that has seen an undo of a pass. */
const undidPass = (view: OpenView) => view.auction.lastUndone?.action.type === 'passed'

describe('undo from a second device that opened the admin link', () => {
  it('reaches every device, and each is still who it was', async () => {
    const { auctionId, adminKey, onAdminDevice, onDadsDevice, onMikesDevice, onSpectatorsDevice, dad, mike } =
      await auctionWithDadAndMike()
    await onDadsDevice.submit({ type: 'bid', playerId: dad.id, amount: 5, byAdmin: false })
    await onMikesDevice.submit({ type: 'bid', playerId: mike.id, amount: 50, byAdmin: false })
    const onDevelopersLaptop = connectDevice(startDevice()).openAuction(auctionId, adminKey)
    expect((await auctionOn(onDevelopersLaptop)).me.isAdmin).toBe(true)

    expect(await onDevelopersLaptop.submit({ type: 'undone' })).toEqual({ ok: true })

    const seen = await Promise.all(
      [onDevelopersLaptop, onAdminDevice, onDadsDevice, onMikesDevice, onSpectatorsDevice].map((device) =>
        auctionOn(device, undidBidOf(50)),
      ),
    )
    for (const { auction } of seen) {
      expect(auction.bidding).toMatchObject({
        lotId: lots2026[0],
        highBid: { playerId: dad.id, amount: 5 },
        turnPlayerId: mike.id,
        minimumBid: 6,
      })
      expect(auction.history).toEqual([
        { type: 'bid', lotId: lots2026[0], playerId: dad.id, amount: 5, byAdmin: false },
      ])
      // The notice every device shows: what the admin undid.
      expect(auction.lastUndone).toEqual({
        action: { type: 'bid', lotId: lots2026[0], playerId: mike.id, amount: 50, byAdmin: false },
        sale: null,
      })
    }
    const [onLaptop, onAdmin, onDads, onMikes, onSpectators] = seen.map((view) => view.me)
    expect(onLaptop).toMatchObject({ isAdmin: true, player: null })
    expect(onAdmin).toMatchObject({ isAdmin: true, adminKey })
    expect(onDads).toMatchObject({ isAdmin: false, isSpectator: false, player: { id: dad.id, name: 'Dad' } })
    expect(onMikes).toMatchObject({ isAdmin: false, isSpectator: false, player: { id: mike.id, name: 'Mike' } })
    expect(onSpectators).toMatchObject({ isAdmin: false, isSpectator: true, player: null })
  })

  it('leaves the player whose turn was undone able to take it again on their own device', async () => {
    const { auctionId, adminKey, onDadsDevice, onMikesDevice, dad, mike } = await auctionWithDadAndMike()
    await onDadsDevice.submit({ type: 'bid', playerId: dad.id, amount: 5, byAdmin: false })
    await onMikesDevice.submit({ type: 'bid', playerId: mike.id, amount: 50, byAdmin: false })
    const onDevelopersLaptop = connectDevice(startDevice()).openAuction(auctionId, adminKey)
    await auctionOn(onDevelopersLaptop)
    await onDevelopersLaptop.submit({ type: 'undone' })

    expect(await onMikesDevice.submit({ type: 'bid', playerId: mike.id, amount: 6, byAdmin: false })).toEqual({
      ok: true,
    })

    const seenByDad = await auctionOn(onDadsDevice, (view) => view.auction.bidding?.highBid?.amount === 6)
    expect(seenByDad.auction.bidding).toMatchObject({ highBid: { playerId: mike.id, amount: 6 }, turnPlayerId: dad.id })
    // The notice goes once play carries on.
    expect(seenByDad.auction.lastUndone).toBeNull()
    expect(seenByDad.me.player).toMatchObject({ name: 'Dad' })
  })

  it('brings a sold lot back up on every device with the winner’s balance restored', async () => {
    const { auctionId, adminKey, onDadsDevice, onMikesDevice, dad, mike } = await auctionWithDadAndMike()
    await onDadsDevice.submit({ type: 'bid', playerId: dad.id, amount: 5, byAdmin: false })
    await onMikesDevice.submit({ type: 'passed', playerId: mike.id, byAdmin: false })
    const sold = await auctionOn(onDadsDevice, (view) => view.auction.sold.length === 1)
    expect(sold.me.player).toMatchObject({ name: 'Dad', balance: 95 })
    const onDevelopersLaptop = connectDevice(startDevice()).openAuction(auctionId, adminKey)
    await auctionOn(onDevelopersLaptop)

    expect(await onDevelopersLaptop.submit({ type: 'undone' })).toEqual({ ok: true })

    for (const device of [onDadsDevice, onMikesDevice]) {
      const seen = await auctionOn(device, undidPass)
      expect(seen.auction.sold).toEqual([])
      expect(seen.auction.bidding).toMatchObject({
        lotId: lots2026[0],
        highBid: { playerId: dad.id, amount: 5 },
        turnPlayerId: mike.id,
      })
      expect(seen.auction.lastUndone?.sale).toEqual({ lotId: lots2026[0], playerId: dad.id, price: 5 })
    }
    expect((await auctionOn(onDadsDevice, undidPass)).me.player).toMatchObject({ name: 'Dad', balance: 100, lots: [] })
    expect((await auctionOn(onMikesDevice, undidPass)).me.player).toMatchObject({ name: 'Mike', balance: 100 })
  })
})

describe('undo after the admin reloads', () => {
  it('still works, and steps back one bid or pass each time', async () => {
    const { auctionId, adminDevice, onDadsDevice, onMikesDevice, dad, mike } = await auctionWithDadAndMike()
    await onDadsDevice.submit({ type: 'bid', playerId: dad.id, amount: 5, byAdmin: false })
    await onMikesDevice.submit({ type: 'bid', playerId: mike.id, amount: 50, byAdmin: false })
    // A reload: a new connection on the same device, which kept its memory.
    const afterReload = connectDevice(adminDevice).openAuction(auctionId)
    expect((await auctionOn(afterReload)).me.isAdmin).toBe(true)

    expect(await afterReload.submit({ type: 'undone' })).toEqual({ ok: true })
    expect((await auctionOn(onMikesDevice, undidBidOf(50))).auction.bidding?.highBid).toEqual({
      playerId: dad.id,
      amount: 5,
    })

    expect(await afterReload.submit({ type: 'undone' })).toEqual({ ok: true })
    const seenByMike = await auctionOn(onMikesDevice, undidBidOf(5))
    expect(seenByMike.auction.bidding).toMatchObject({ highBid: null, turnPlayerId: dad.id })
    expect(seenByMike.me.player).toMatchObject({ name: 'Mike' })
  })

  it('is refused with the reason when there is no bid or pass left to undo', async () => {
    const { onAdminDevice, onDadsDevice, dad } = await auctionWithDadAndMike()
    const nothingToUndo = { ok: false, reason: 'There is no bid or pass to undo.' }

    expect(await onAdminDevice.submit({ type: 'undone' })).toEqual(nothingToUndo)

    await onDadsDevice.submit({ type: 'passed', playerId: dad.id, byAdmin: false })
    expect(await onAdminDevice.submit({ type: 'undone' })).toEqual({ ok: true })
    expect(await onAdminDevice.submit({ type: 'undone' })).toEqual(nothingToUndo)
    // The auction is still started, with its players, at the first lot.
    const seen = await auctionOn(onAdminDevice, undidPass)
    expect(seen.auction).toMatchObject({ stage: 'bidding', bidding: { lotId: lots2026[0], turnPlayerId: dad.id } })
    expect(seen.auction.players.map((player) => player.name)).toEqual(['Dad', 'Mike'])
  })
})

describe('undo of the sale that completed the auction', () => {
  it('puts every device back into bidding on the last lot sold', async () => {
    // With $1 each, Dad and Mike buy a lot apiece and nobody can open a third.
    const { onAdminDevice, onDadsDevice, onMikesDevice, dad, mike } = await auctionWithDadAndMike(1)
    await onDadsDevice.submit({ type: 'bid', playerId: dad.id, amount: 1, byAdmin: false })
    await onMikesDevice.submit({ type: 'bid', playerId: mike.id, amount: 1, byAdmin: false })
    expect((await auctionOn(onAdminDevice, (view) => view.auction.stage === 'complete')).auction.sold).toHaveLength(2)

    expect(await onAdminDevice.submit({ type: 'undone' })).toEqual({ ok: true })

    for (const device of [onAdminDevice, onDadsDevice, onMikesDevice]) {
      const seen = await auctionOn(device, undidBidOf(1))
      expect(seen.auction).toMatchObject({
        stage: 'bidding',
        bidding: { lotId: lots2026[1], highBid: null, turnPlayerId: mike.id },
        sold: [{ lotId: lots2026[0], playerId: dad.id, price: 1 }],
      })
    }
    expect((await auctionOn(onMikesDevice, undidBidOf(1))).me.player).toMatchObject({ name: 'Mike', balance: 1 })
  })
})

describe('undo on a device that is not the admin', () => {
  it('is refused, and nothing is undone', async () => {
    const { onDadsDevice, onMikesDevice, onSpectatorsDevice, dad, mike } = await auctionWithDadAndMike()
    await onDadsDevice.submit({ type: 'bid', playerId: dad.id, amount: 5, byAdmin: false })
    const notTheAdmin = { ok: false, reason: 'Only the admin can do that.' }

    expect(await onMikesDevice.submit({ type: 'undone' })).toEqual(notTheAdmin)
    expect(await onDadsDevice.submit({ type: 'undone' })).toEqual(notTheAdmin)
    expect(await onSpectatorsDevice.submit({ type: 'undone' })).toEqual(notTheAdmin)

    // Mike's raise is checked against Dad's bid, which still stands.
    expect(await onMikesDevice.submit({ type: 'bid', playerId: mike.id, amount: 5, byAdmin: false })).toEqual({
      ok: false,
      reason: 'The minimum bid is $6.',
    })
    expect((await auctionOn(onMikesDevice)).auction.lastUndone).toBeNull()
  })
})
