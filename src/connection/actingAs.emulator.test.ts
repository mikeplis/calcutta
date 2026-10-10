import { afterEach, describe, expect, it } from 'vitest'
import { bracketFor } from '../bracket/bracket'
import { turnTakerOn } from '../screens/auction/turnTaker'
import { shutDownDevices, startDevice } from '../testing/devices'
import { auctionOn } from '../testing/watching'
import { connectDevice, type OpenAuction, type OpenView } from './connection'

afterEach(shutDownDevices)

const lots2026 = bracketFor(2026)?.lots.map((lot) => lot.id) ?? []

/** An auction of the 2026 lots, open on the device of the admin who created it. */
async function auctionOnAdminDevice() {
  const admin = connectDevice(startDevice())
  const created = await admin.createAuction({ name: 'Rehearsal', startingBalance: 100, tournamentYear: 2026 })
  if (!created.ok) throw new Error(created.reason)
  return { auctionId: created.auctionId, onAdminDevice: admin.openAuction(created.auctionId) }
}

/** How many bids and passes a device has seen. */
const turnsTaken = (count: number) => (view: OpenView) =>
  view.auction.history.filter((entry) => entry.type !== 'sold').length === count

describe('an admin running a whole auction alone', () => {
  it('sells every lot to three players the admin added, from the one admin device', async () => {
    const { onAdminDevice } = await auctionOnAdminDevice()
    for (const name of ['Dave', 'Erin', 'Fay']) {
      expect(await onAdminDevice.submit({ type: 'added', name })).toEqual({ ok: true })
    }
    expect(await onAdminDevice.submit({ type: 'started' })).toEqual({ ok: true })
    // Kept open for the whole auction, so each look below is at a live view.
    const stopWatching = onAdminDevice.subscribe(() => {})

    let view = await auctionOn(onAdminDevice, (seen) => seen.auction.stage === 'bidding')
    // The admin never joined, so every turn is another player's.
    expect(view.me).toMatchObject({ player: null, isAdmin: true })

    let turns = 0
    while (view.auction.stage === 'bidding') {
      const taker = turnTakerOn(view.me, view.auction)
      if (taker === null || view.auction.bidding === null) throw new Error('The admin device has no turn to take.')
      expect(taker.byAdmin).toBe(true)
      const { player } = taker
      // Whoever has the fewest lots opens for $1 and the others pass, so the lots are shared out.
      const fewestLots = Math.min(...view.auction.players.map((each) => each.lots.length))
      const bids = view.auction.bidding.highBid === null && player.lots.length === fewestLots
      const sent = await onAdminDevice.submit(
        bids
          ? { type: 'bid', playerId: player.id, amount: view.auction.bidding.minimumBid, byAdmin: true }
          : { type: 'passed', playerId: player.id, byAdmin: true },
      )
      expect(sent).toEqual({ ok: true })
      turns += 1
      view = await auctionOn(onAdminDevice, turnsTaken(turns))
    }
    stopWatching()

    const { auction } = view
    expect(auction.stage).toBe('complete')
    expect(auction.bidding).toBeNull()
    expect(lots2026).toHaveLength(52)
    expect(auction.sold.map((lot) => lot.lotId)).toEqual(lots2026)
    expect(auction.sold.every((lot) => lot.price === 1)).toBe(true)
    // 52 lots at $1 each, shared as evenly as three players can share them.
    expect(auction.players.map((player) => player.lots.length).sort()).toEqual([17, 17, 18])
    expect(auction.players.map((player) => player.balance).sort()).toEqual([82, 83, 83])
    // Every bid and pass was the named player's, entered by the admin.
    const taken = auction.history.filter((entry) => entry.type !== 'sold')
    expect(taken.length).toBe(turns)
    expect(taken.every((entry) => entry.byAdmin)).toBe(true)
    expect(taken.filter((entry) => entry.type === 'bid')).toHaveLength(52)
  }, 120_000)
})

describe('an admin who is also a player', () => {
  /** Started with Mike, who is the admin, then Dad on a device of his own. */
  async function auctionWithAdminMikeAndDad() {
    const { auctionId, onAdminDevice } = await auctionOnAdminDevice()
    const onDadsDevice = connectDevice(startDevice()).openAuction(auctionId)
    await onAdminDevice.join('Mike')
    await onDadsDevice.join('Dad')
    await onAdminDevice.submit({ type: 'started' })
    const [mike, dad] = (await auctionOn(onDadsDevice, (view) => view.auction.stage === 'bidding')).auction.players
    return { onAdminDevice, onDadsDevice, mike, dad }
  }

  const offered = async (device: OpenAuction, turns: number) => {
    // A device may still be showing the lobby just after Start.
    const view = await auctionOn(device, (seen) => seen.auction.stage === 'bidding' && turnsTaken(turns)(seen))
    return turnTakerOn(view.me, view.auction)
  }

  it('takes their own turn as themselves and another player’s as the admin, and every device sees which', async () => {
    const { onAdminDevice, onDadsDevice, mike, dad } = await auctionWithAdminMikeAndDad()

    // Mike's own turn: the admin device has a player's own controls, and Dad's has none.
    expect(await offered(onAdminDevice, 0)).toMatchObject({ player: { name: 'Mike' }, byAdmin: false })
    expect(await offered(onDadsDevice, 0)).toBeNull()
    expect(await onAdminDevice.submit({ type: 'bid', playerId: mike.id, amount: 5, byAdmin: false })).toEqual({
      ok: true,
    })

    // Dad's turn: his own device has his controls, and the admin device has controls for him.
    expect(await offered(onDadsDevice, 1)).toMatchObject({ player: { name: 'Dad' }, byAdmin: false })
    expect(await offered(onAdminDevice, 1)).toMatchObject({ player: { name: 'Dad' }, byAdmin: true })
    expect(await onAdminDevice.submit({ type: 'bid', playerId: dad.id, amount: 6, byAdmin: true })).toEqual({
      ok: true,
    })

    for (const device of [onAdminDevice, onDadsDevice]) {
      const seen = await auctionOn(device, turnsTaken(2))
      expect(seen.auction.bidding).toMatchObject({ highBid: { playerId: dad.id, amount: 6 }, turnPlayerId: mike.id })
      expect(seen.auction.history).toEqual([
        { type: 'bid', lotId: lots2026[0], playerId: mike.id, amount: 5, byAdmin: false },
        { type: 'bid', lotId: lots2026[0], playerId: dad.id, amount: 6, byAdmin: true },
      ])
    }
    // Each device is still who it was.
    expect((await auctionOn(onAdminDevice)).me).toMatchObject({ player: { name: 'Mike' }, isAdmin: true })
    expect((await auctionOn(onDadsDevice)).me).toMatchObject({ player: { name: 'Dad' }, isAdmin: false })
  })

  it('passes for a player whose turn it is, and the lot sells as if they had passed', async () => {
    const { onAdminDevice, onDadsDevice, mike, dad } = await auctionWithAdminMikeAndDad()
    await onAdminDevice.submit({ type: 'bid', playerId: mike.id, amount: 5, byAdmin: false })

    expect(await onAdminDevice.submit({ type: 'passed', playerId: dad.id, byAdmin: true })).toEqual({ ok: true })

    const seen = await auctionOn(onDadsDevice, turnsTaken(2))
    expect(seen.auction.sold).toEqual([{ lotId: lots2026[0], playerId: mike.id, price: 5 }])
    expect(seen.auction.history.at(-2)).toEqual({ type: 'passed', lotId: lots2026[0], playerId: dad.id, byAdmin: true })
  })

  it('cannot act as a player whose turn it is not', async () => {
    const { onAdminDevice, dad } = await auctionWithAdminMikeAndDad()

    expect(await onAdminDevice.submit({ type: 'passed', playerId: dad.id, byAdmin: true })).toEqual({
      ok: false,
      reason: "It is Mike's turn, not Dad's.",
    })
  })

  it('cannot enter another player’s turn as if that player had entered it', async () => {
    const { onAdminDevice, mike, dad } = await auctionWithAdminMikeAndDad()
    await onAdminDevice.submit({ type: 'bid', playerId: mike.id, amount: 5, byAdmin: false })

    expect(await onAdminDevice.submit({ type: 'bid', playerId: dad.id, amount: 6, byAdmin: false })).toEqual({
      ok: false,
      reason: 'This device is not that player.',
    })
  })
})
