import { afterEach, describe, expect, it } from 'vitest'
import { auctionWithDadAndMike, turnsTaken } from '../testing/auctions'
import { shutDownDevices, startDevice } from '../testing/devices'
import { LOTS_2026 } from '../testing/lots'
import { auctionOn, openOn } from '../testing/watching'
import { connectDevice } from './connection'

afterEach(shutDownDevices)

const movedOn = { ok: false, reason: 'The auction moved on before that reached it. Look at where it stands now.' }

describe('two devices sending the same thing for the auction they are both looking at', () => {
  it('undoes one turn when two admin devices tap Undo for one mistake', async () => {
    const { auctionId, adminKey, onAdminDevice, onDadsDevice, onMikesDevice, dad, mike } = await auctionWithDadAndMike()
    await onDadsDevice.bid(5)
    // The mistake: Mike meant $6.
    await onMikesDevice.bid(60)
    const onDevelopersLaptop = connectDevice(startDevice()).openAuction(auctionId, adminKey)
    await openOn(onAdminDevice, turnsTaken(2))
    await openOn(onDevelopersLaptop, turnsTaken(2))

    const results = await Promise.all([
      onAdminDevice.submit({ type: 'undone' }),
      onDevelopersLaptop.submit({ type: 'undone' }),
    ])

    expect(results.filter((result) => result.ok)).toHaveLength(1)
    expect(results.filter((result) => !result.ok)).toEqual([movedOn])
    // Dad's bid still stands. A second undo would have taken it back too.
    const seen = await auctionOn(onMikesDevice, (view) => view.auction.lastUndone !== null)
    expect(seen.auction.bidding).toMatchObject({ highBid: { playerId: dad.id, amount: 5 }, turnPlayerId: mike.id })
    expect(seen.auction.history).toEqual([
      { type: 'bid', lotId: LOTS_2026[0], playerId: dad.id, amount: 5, byAdmin: false },
    ])
  })

  it('reverses a sale only once, then charges only the new owner on resale', async () => {
    const { auctionId, adminKey, onAdminDevice, onDadsDevice, onMikesDevice, mike } = await auctionWithDadAndMike()
    await onDadsDevice.bid(5)
    await onMikesDevice.pass()
    const other = connectDevice(startDevice()).openAuction(auctionId, adminKey)
    await Promise.all([openOn(onAdminDevice, turnsTaken(2)), openOn(other, turnsTaken(2))])

    const attempts = await Promise.all([onAdminDevice, other].map(device => device.submit({ type: 'undone' })))
    expect(attempts).toContainEqual({ ok: true })
    expect(attempts).toContainEqual(movedOn)
    const reopened = await auctionOn(onMikesDevice, turnsTaken(1))
    expect(reopened.auction.sold).toEqual([])
    expect(reopened.auction.players.map(player => player.balance)).toEqual([100, 100])

    expect(await onMikesDevice.bid(6)).toEqual({ ok: true })
    expect(await onDadsDevice.pass()).toEqual({ ok: true })
    const returned = connectDevice(startDevice()).openAuction(auctionId)
    const { auction } = await auctionOn(returned)
    expect(auction.sold).toEqual([{ lotId: LOTS_2026[0], playerId: mike.id, price: 6 }])
    expect(auction.players.map(player => [player.balance, player.lots.length])).toEqual([[100, 0], [94, 1]])
  })

  it('takes one bid when a player and the admin acting as them both send it, and does not open the next lot with the other', async () => {
    const { onAdminDevice, onDadsDevice, onMikesDevice, dad } = await auctionWithDadAndMike()
    // Dad buys the first lot for $40 and Mike the second for $90, so Dad has $60 and Mike $10.
    await onDadsDevice.bid(40)
    await onMikesDevice.pass()
    await onDadsDevice.pass()
    // Dad cannot beat $90, so the lot sells at once.
    await onMikesDevice.bid(90)
    // Mike passes the right to open the third lot to Dad.
    await onMikesDevice.pass()
    await openOn(onDadsDevice, turnsTaken(5))
    await openOn(onAdminDevice, turnsTaken(5))

    // Mike cannot beat $20, so the first bid to arrive sells the lot and Dad
    // has first right to open the next, where the same bid would be legal.
    const results = await Promise.all([
      onDadsDevice.bid(20),
      onAdminDevice.bid(20),
    ])

    expect(results.filter((result) => result.ok)).toHaveLength(1)
    expect(results.filter((result) => !result.ok)).toEqual([movedOn])
    const seen = await auctionOn(onMikesDevice, turnsTaken(6))
    expect(seen.auction.sold).toHaveLength(3)
    expect(seen.auction.sold[2]).toEqual({ lotId: LOTS_2026[2], playerId: dad.id, price: 20 })
    expect(seen.auction.bidding).toMatchObject({ lotId: LOTS_2026[3], highBid: null, turnPlayerId: dad.id })
    expect(seen.auction.players.map((player) => [player.name, player.balance])).toEqual([
      ['Dad', 40],
      ['Mike', 10],
    ])
  })
})

describe('a device sending one thing straight after another', () => {
  it('is not refused for the change it made itself', async () => {
    const { onAdminDevice, dad } = await auctionWithDadAndMike()
    await openOn(onAdminDevice, (view) => view.auction.stage === 'bidding')

    // Nothing here waits for the device to be shown its own bid.
    expect(await onAdminDevice.bid(5)).toEqual({ ok: true })
    expect(await onAdminDevice.bid(6)).toEqual({ ok: true })
    expect(await onAdminDevice.submit({ type: 'undone' })).toEqual({ ok: true })
    expect(await onAdminDevice.pass()).toEqual({ ok: true })

    const seen = await auctionOn(onAdminDevice, (view) => view.auction.sold.length === 1)
    expect(seen.auction.sold).toEqual([{ lotId: LOTS_2026[0], playerId: dad.id, price: 5 }])
  })

  it('shows the device its own change at once', async () => {
    const { onDadsDevice, dad, mike } = await auctionWithDadAndMike()
    await openOn(onDadsDevice, (view) => view.auction.stage === 'bidding')

    await onDadsDevice.bid(5)

    const view = onDadsDevice.current()
    expect(view.status === 'open' && view.auction.bidding).toMatchObject({
      highBid: { playerId: dad.id, amount: 5 },
      turnPlayerId: mike.id,
    })
  })
})

describe('a device that sends a turn after the auction moved on, where the turn is no longer legal', () => {
  it('is told why by the rules', async () => {
    const { auctionId, onDadsDevice, dad } = await auctionWithDadAndMike()
    const onDadsLaptop = connectDevice(startDevice()).openAuction(auctionId)
    await openOn(onDadsLaptop, (view) => view.auction.stage === 'bidding')
    onDadsLaptop.choosePlayer(dad.id)
    await openOn(onDadsDevice, (view) => view.auction.stage === 'bidding')

    const results = await Promise.all([
      onDadsDevice.bid(5),
      onDadsLaptop.bid(7),
    ])

    expect(results.filter((result) => !result.ok)).toEqual([{ ok: false, reason: "It is Mike's turn, not Dad's." }])
  })
})

describe('devices joining at the same moment while looking at the lobby', () => {
  it('all get in', async () => {
    const admin = connectDevice(startDevice())
    const created = await admin.createAuction({ name: 'Plis family', startingBalance: 100, tournamentYear: 2026 })
    if (!created.ok) throw new Error(created.reason)
    const joiners = ['Dad', 'Mike', 'Aunt Sue'].map((name) => ({
      name,
      onDevice: connectDevice(startDevice()).openAuction(created.auctionId),
    }))
    for (const { onDevice } of joiners) await openOn(onDevice)

    const results = await Promise.all(joiners.map(({ name, onDevice }) => onDevice.join(name)))

    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }])
  })
})
