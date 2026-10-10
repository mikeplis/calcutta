import { afterEach, describe, expect, it } from 'vitest'
import { bracketFor } from '../bracket/bracket'
import { shutDownDevices, startDevice } from '../testing/devices'
import { auctionOn } from '../testing/watching'
import { connectDevice, type OpenAuction, type OpenView } from './connection'

afterEach(shutDownDevices)

const lots2026 = bracketFor(2026)?.lots.map((lot) => lot.id) ?? []

/** A started auction of the 2026 lots with Dad then Mike in the rotation, each on a device of their own. */
async function auctionWithDadAndMike() {
  const admin = connectDevice(startDevice())
  const created = await admin.createAuction({ name: 'Plis family', startingBalance: 100, tournamentYear: 2026 })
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

/** How many bids and passes a device has seen. */
const turnsTaken = (count: number) => (view: OpenView) =>
  view.auction.history.filter((entry) => entry.type !== 'sold').length === count

function bidOn(device: OpenAuction, playerId: string, amount: number) {
  return device.submit({ type: 'bid', playerId, amount, byAdmin: false })
}

function passOn(device: OpenAuction, playerId: string) {
  return device.submit({ type: 'passed', playerId, byAdmin: false })
}

describe('two devices bidding in turn', () => {
  it('shows every device the first lot, with the first player in the rotation to open', async () => {
    const { onAdminDevice, onDadsDevice, onMikesDevice, dad } = await auctionWithDadAndMike()

    for (const device of [onAdminDevice, onDadsDevice, onMikesDevice]) {
      const seen = await auctionOn(device, (view) => view.auction.stage === 'bidding')
      expect(seen.auction.bidding).toEqual({
        lotId: lots2026[0],
        highBid: null,
        turnPlayerId: dad.id,
        minimumBid: 1,
        outPlayerIds: [],
      })
    }
  })

  it('shows each bid on every device and moves the turn on', async () => {
    const { onAdminDevice, onDadsDevice, onMikesDevice, dad, mike } = await auctionWithDadAndMike()

    expect(await bidOn(onDadsDevice, dad.id, 5)).toEqual({ ok: true })

    for (const device of [onAdminDevice, onDadsDevice, onMikesDevice]) {
      const seen = await auctionOn(device, turnsTaken(1))
      expect(seen.auction.bidding).toMatchObject({
        highBid: { playerId: dad.id, amount: 5 },
        turnPlayerId: mike.id,
        minimumBid: 6,
      })
    }

    expect(await bidOn(onMikesDevice, mike.id, 6)).toEqual({ ok: true })

    for (const device of [onAdminDevice, onDadsDevice, onMikesDevice]) {
      const seen = await auctionOn(device, turnsTaken(2))
      expect(seen.auction.bidding).toMatchObject({
        highBid: { playerId: mike.id, amount: 6 },
        turnPlayerId: dad.id,
        minimumBid: 7,
      })
    }
  })

  it('sells the lot on every device when the other player passes, and brings up the next', async () => {
    const { onDadsDevice, onMikesDevice, dad, mike } = await auctionWithDadAndMike()
    await bidOn(onDadsDevice, dad.id, 5)
    await bidOn(onMikesDevice, mike.id, 6)

    expect(await passOn(onDadsDevice, dad.id)).toEqual({ ok: true })

    const seenByDad = await auctionOn(onDadsDevice, turnsTaken(3))
    const seenByMike = await auctionOn(onMikesDevice, turnsTaken(3))
    expect(seenByDad.auction).toEqual(seenByMike.auction)
    expect(seenByMike.auction.sold).toEqual([{ lotId: lots2026[0], playerId: mike.id, price: 6 }])
    expect(seenByMike.auction.players.map((player) => [player.name, player.balance])).toEqual([
      ['Dad', 100],
      ['Mike', 94],
    ])
    expect(seenByMike.auction.bidding).toMatchObject({ lotId: lots2026[1], highBid: null, turnPlayerId: mike.id })
    // Each device is still the player it was, with that player's new balance.
    expect(seenByMike.me.player).toMatchObject({ name: 'Mike', balance: 94 })
    expect(seenByDad.me.player).toMatchObject({ name: 'Dad', balance: 100 })
  })

  it('lets the opener pass the right to open to the next device', async () => {
    const { onDadsDevice, onMikesDevice, dad, mike } = await auctionWithDadAndMike()

    expect(await passOn(onDadsDevice, dad.id)).toEqual({ ok: true })

    const seenByMike = await auctionOn(onMikesDevice, turnsTaken(1))
    expect(seenByMike.auction.bidding).toMatchObject({ highBid: null, turnPlayerId: mike.id, outPlayerIds: [] })
    expect(await bidOn(onMikesDevice, mike.id, 1)).toEqual({ ok: true })
  })
})

describe('a device submitting out of turn', () => {
  it('is refused with the reason, and no device sees a change', async () => {
    const { onDadsDevice, onMikesDevice, dad, mike } = await auctionWithDadAndMike()

    expect(await bidOn(onMikesDevice, mike.id, 5)).toEqual({ ok: false, reason: "It is Dad's turn, not Mike's." })
    expect(await passOn(onMikesDevice, mike.id)).toEqual({ ok: false, reason: "It is Dad's turn, not Mike's." })

    // Dad's bid is the first thing either device sees happen.
    await bidOn(onDadsDevice, dad.id, 2)
    for (const device of [onDadsDevice, onMikesDevice]) {
      const seen = await auctionOn(device, turnsTaken(1))
      expect(seen.auction.history).toEqual([
        { type: 'bid', lotId: lots2026[0], playerId: dad.id, amount: 2, byAdmin: false },
      ])
    }
  })

  it('is refused when its player has just bid and the turn has moved on', async () => {
    const { onDadsDevice, dad } = await auctionWithDadAndMike()
    await bidOn(onDadsDevice, dad.id, 5)

    expect(await bidOn(onDadsDevice, dad.id, 6)).toEqual({ ok: false, reason: "It is Mike's turn, not Dad's." })
  })
})

describe('a bid the rules refuse', () => {
  it('comes back with the reason and changes nothing', async () => {
    const { onDadsDevice, onMikesDevice, dad, mike } = await auctionWithDadAndMike()

    expect(await bidOn(onDadsDevice, dad.id, 0)).toEqual({ ok: false, reason: 'The minimum bid is $1.' })
    expect(await bidOn(onDadsDevice, dad.id, 2.5)).toEqual({
      ok: false,
      reason: 'A bid must be a whole number of dollars.',
    })
    expect(await bidOn(onDadsDevice, dad.id, 101)).toEqual({ ok: false, reason: 'Dad has only $100 to bid with.' })

    await bidOn(onDadsDevice, dad.id, 5)
    expect(await bidOn(onMikesDevice, mike.id, 5)).toEqual({ ok: false, reason: 'The minimum bid is $6.' })
    expect((await auctionOn(onMikesDevice, turnsTaken(1))).auction.bidding?.highBid).toEqual({
      playerId: dad.id,
      amount: 5,
    })
  })
})

describe('two devices submitting at the same moment', () => {
  it('takes one, and checks the other against the list that includes it', async () => {
    const { auctionId, onDadsDevice, onMikesDevice, dad, mike } = await auctionWithDadAndMike()
    // Dad is in on a laptop as well as his phone, and taps Bid on both.
    const onDadsLaptop = connectDevice(startDevice()).openAuction(auctionId)
    await auctionOn(onDadsLaptop)
    onDadsLaptop.choosePlayer(dad.id)

    const results = await Promise.all([bidOn(onDadsDevice, dad.id, 5), bidOn(onDadsLaptop, dad.id, 7)])

    expect(results.filter((result) => result.ok)).toHaveLength(1)
    expect(results.filter((result) => !result.ok)).toEqual([{ ok: false, reason: "It is Mike's turn, not Dad's." }])
    const winningAmount = results[0].ok ? 5 : 7
    for (const device of [onDadsDevice, onDadsLaptop, onMikesDevice]) {
      const seen = await auctionOn(device, turnsTaken(1))
      expect(seen.auction.bidding).toMatchObject({
        highBid: { playerId: dad.id, amount: winningAmount },
        turnPlayerId: mike.id,
      })
      expect(seen.auction.history).toHaveLength(1)
    }
  })

  it('refuses a pass that arrives after the lot it was meant for has sold', async () => {
    const { auctionId, onDadsDevice, onMikesDevice, dad, mike } = await auctionWithDadAndMike()
    const onMikesLaptop = connectDevice(startDevice()).openAuction(auctionId)
    await auctionOn(onMikesLaptop)
    onMikesLaptop.choosePlayer(mike.id)
    await bidOn(onDadsDevice, dad.id, 5)

    // Mike taps Pass on both his devices. The first sells the lot to Dad.
    const results = await Promise.all([passOn(onMikesDevice, mike.id), passOn(onMikesLaptop, mike.id)])

    expect(results.filter((result) => result.ok)).toHaveLength(1)
    expect(results.filter((result) => !result.ok)).toEqual([{ ok: false, reason: "It is Dad's turn, not Mike's." }])
    const seen = await auctionOn(onMikesLaptop, turnsTaken(2))
    expect(seen.auction.sold).toEqual([{ lotId: lots2026[0], playerId: dad.id, price: 5 }])
    expect(seen.auction.bidding).toMatchObject({ lotId: lots2026[1], highBid: null, turnPlayerId: dad.id })
  })
})

describe('a device bidding or passing for a player it is not', () => {
  it('is refused on another player’s device', async () => {
    const { onMikesDevice, dad } = await auctionWithDadAndMike()
    const notYou = { ok: false, reason: 'This device is not that player.' }

    expect(await bidOn(onMikesDevice, dad.id, 5)).toEqual(notYou)
    expect(await passOn(onMikesDevice, dad.id)).toEqual(notYou)
  })

  it('is refused on a spectator’s device', async () => {
    const { auctionId, dad } = await auctionWithDadAndMike()
    const onSpectatorsDevice = connectDevice(startDevice()).openAuction(auctionId)
    await auctionOn(onSpectatorsDevice)
    onSpectatorsDevice.watch()

    expect(await bidOn(onSpectatorsDevice, dad.id, 5)).toEqual({ ok: false, reason: 'This device is not that player.' })
  })

  it('is refused as an admin entry on a device that is not the admin', async () => {
    const { onMikesDevice, dad } = await auctionWithDadAndMike()

    expect(await onMikesDevice.submit({ type: 'bid', playerId: dad.id, amount: 5, byAdmin: true })).toEqual({
      ok: false,
      reason: 'Only the admin can do that.',
    })
    expect(await onMikesDevice.submit({ type: 'passed', playerId: dad.id, byAdmin: true })).toEqual({
      ok: false,
      reason: 'Only the admin can do that.',
    })
  })

  it('works for a device that has said it is that player', async () => {
    const { auctionId, dad } = await auctionWithDadAndMike()
    const onNewPhone = connectDevice(startDevice()).openAuction(auctionId)
    await auctionOn(onNewPhone)
    onNewPhone.choosePlayer(dad.id)

    expect(await bidOn(onNewPhone, dad.id, 5)).toEqual({ ok: true })
  })
})
