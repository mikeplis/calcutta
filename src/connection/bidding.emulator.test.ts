import { afterEach, describe, expect, it } from 'vitest'
import { shutDownDevices, startDevice } from '../testing/devices'
import { auctionWithDadAndMike, turnsTaken } from '../testing/auctions'
import { LOTS_2026 } from '../testing/lots'
import { auctionOn } from '../testing/watching'
import { connectDevice } from './connection'

afterEach(shutDownDevices)

describe('two devices bidding in turn', () => {
  it('shows every device the first lot, with the first player in the rotation to open', async () => {
    const { onAdminDevice, onDadsDevice, onMikesDevice, dad } = await auctionWithDadAndMike()

    for (const device of [onAdminDevice, onDadsDevice, onMikesDevice]) {
      const seen = await auctionOn(device, (view) => view.auction.stage === 'bidding')
      expect(seen.auction.bidding).toEqual({
        lotId: LOTS_2026[0],
        highBid: null,
        turnPlayerId: dad.id,
        minimumBid: 1,
        outPlayerIds: [],
      })
    }
  })

  it('shows each bid on every device and moves the turn on', async () => {
    const { onAdminDevice, onDadsDevice, onMikesDevice, dad, mike } = await auctionWithDadAndMike()

    expect(await onDadsDevice.bid(5)).toEqual({ ok: true })

    for (const device of [onAdminDevice, onDadsDevice, onMikesDevice]) {
      const seen = await auctionOn(device, turnsTaken(1))
      expect(seen.auction.bidding).toMatchObject({
        highBid: { playerId: dad.id, amount: 5 },
        turnPlayerId: mike.id,
        minimumBid: 6,
      })
    }

    expect(await onMikesDevice.bid(6)).toEqual({ ok: true })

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
    const { onDadsDevice, onMikesDevice, mike } = await auctionWithDadAndMike()
    await onDadsDevice.bid(5)
    await onMikesDevice.bid(6)

    expect(await onDadsDevice.pass()).toEqual({ ok: true })

    const seenByDad = await auctionOn(onDadsDevice, turnsTaken(3))
    const seenByMike = await auctionOn(onMikesDevice, turnsTaken(3))
    expect(seenByDad.auction).toEqual(seenByMike.auction)
    expect(seenByMike.auction.sold).toEqual([{ lotId: LOTS_2026[0], playerId: mike.id, price: 6 }])
    expect(seenByMike.auction.players.map((player) => [player.name, player.balance])).toEqual([
      ['Dad', 100],
      ['Mike', 94],
    ])
    expect(seenByMike.auction.bidding).toMatchObject({ lotId: LOTS_2026[1], highBid: null, turnPlayerId: mike.id })
    // Each device is still the player it was, with that player's new balance.
    expect(seenByMike.me.player).toMatchObject({ name: 'Mike', balance: 94 })
    expect(seenByDad.me.player).toMatchObject({ name: 'Dad', balance: 100 })
  })

  it('lets the opener pass the right to open to the next device', async () => {
    const { onDadsDevice, onMikesDevice, mike } = await auctionWithDadAndMike()

    expect(await onDadsDevice.pass()).toEqual({ ok: true })

    const seenByMike = await auctionOn(onMikesDevice, turnsTaken(1))
    expect(seenByMike.auction.bidding).toMatchObject({ highBid: null, turnPlayerId: mike.id, outPlayerIds: [] })
    expect(await onMikesDevice.bid(1)).toEqual({ ok: true })
  })
})

describe('a device submitting out of turn', () => {
  it('is refused with the reason, and no device sees a change', async () => {
    const { onDadsDevice, onMikesDevice, dad } = await auctionWithDadAndMike()

    expect(await onMikesDevice.bid(5)).toEqual({ ok: false, reason: "It is Dad's turn, not Mike's." })
    expect(await onMikesDevice.pass()).toEqual({ ok: false, reason: "It is Dad's turn, not Mike's." })

    // Dad's bid is the first thing either device sees happen.
    await onDadsDevice.bid(2)
    for (const device of [onDadsDevice, onMikesDevice]) {
      const seen = await auctionOn(device, turnsTaken(1))
      expect(seen.auction.history).toEqual([
        { type: 'bid', lotId: LOTS_2026[0], playerId: dad.id, amount: 2, byAdmin: false },
      ])
    }
  })

  it('is refused when its player has just bid and the turn has moved on', async () => {
    const { onDadsDevice } = await auctionWithDadAndMike()
    await onDadsDevice.bid(5)

    expect(await onDadsDevice.bid(6)).toEqual({ ok: false, reason: "It is Mike's turn, not Dad's." })
  })
})

describe('a bid the rules refuse', () => {
  it('comes back with the reason and changes nothing', async () => {
    const { onDadsDevice, onMikesDevice, dad } = await auctionWithDadAndMike()

    expect(await onDadsDevice.bid(0)).toEqual({ ok: false, reason: 'The minimum bid is $1.' })
    expect(await onDadsDevice.bid(2.5)).toEqual({
      ok: false,
      reason: 'A bid must be a whole number of dollars.',
    })
    expect(await onDadsDevice.bid(101)).toEqual({ ok: false, reason: 'Dad has only $100 to bid with.' })

    await onDadsDevice.bid(5)
    expect(await onMikesDevice.bid(5)).toEqual({ ok: false, reason: 'The minimum bid is $6.' })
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

    const results = await Promise.all([onDadsDevice.bid(5), onDadsLaptop.bid(7)])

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
    await onDadsDevice.bid(5)

    // Mike taps Pass on both his devices. The first sells the lot to Dad.
    const results = await Promise.all([onMikesDevice.pass(), onMikesLaptop.pass()])

    expect(results.filter((result) => result.ok)).toHaveLength(1)
    expect(results.filter((result) => !result.ok)).toEqual([{ ok: false, reason: "It is Dad's turn, not Mike's." }])
    const seen = await auctionOn(onMikesLaptop, turnsTaken(2))
    expect(seen.auction.sold).toEqual([{ lotId: LOTS_2026[0], playerId: dad.id, price: 5 }])
    expect(seen.auction.bidding).toMatchObject({ lotId: LOTS_2026[1], highBid: null, turnPlayerId: dad.id })
  })
})

describe('a device that is no player', () => {
  const noTurn = { ok: false, reason: 'This device is not a player, so it has no turn to take.' }

  it('is refused a bid and a pass before it has said who it is', async () => {
    const { auctionId } = await auctionWithDadAndMike()
    const onNewPhone = connectDevice(startDevice()).openAuction(auctionId)

    expect(await onNewPhone.bid(5)).toEqual(noTurn)
    expect(await onNewPhone.pass()).toEqual(noTurn)
  })

  it('is refused a bid and a pass while it is watching', async () => {
    const { auctionId } = await auctionWithDadAndMike()
    const onSpectatorsDevice = connectDevice(startDevice()).openAuction(auctionId)
    await auctionOn(onSpectatorsDevice)
    onSpectatorsDevice.watch()

    expect(await onSpectatorsDevice.bid(5)).toEqual(noTurn)
    expect(await onSpectatorsDevice.pass()).toEqual(noTurn)
  })

  it('can bid once it has said it is the player whose turn it is', async () => {
    const { auctionId, dad } = await auctionWithDadAndMike()
    const onNewPhone = connectDevice(startDevice()).openAuction(auctionId)
    await auctionOn(onNewPhone)
    onNewPhone.choosePlayer(dad.id)

    expect(await onNewPhone.bid(5)).toEqual({ ok: true })
  })
})
