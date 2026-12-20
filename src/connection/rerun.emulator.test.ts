// What happens to a turn when another device writes after it has read the
// auction and before it is stored. Firestore then reruns the transaction
// against the longer list, and these make that happen every time.

import { afterEach, describe, expect, it, vi } from 'vitest'
import { auctionWithDadAndMike, createdAuction, names, turnsTaken } from '../testing/auctions'
import { shutDownDevices, startDevice } from '../testing/devices'
import { LOTS_2026 } from '../testing/lots'
import { auctionOn, openOn } from '../testing/watching'
import { connectDevice, type OpenAuction, type Submitted } from './connection'

const next = vi.hoisted(() => ({
  /** What another device does between the next transaction's first read and its write. */
  interruption: null as (() => Promise<unknown>) | null,
  /** How many times the interrupted transaction has read the auction. */
  attempts: 0,
}))

vi.mock('firebase/firestore', async (importOriginal) => {
  const firestore = await importOriginal<typeof import('firebase/firestore')>()
  const runTransaction: typeof firestore.runTransaction = (database, update, options) => {
    const { interruption } = next
    if (interruption === null) return firestore.runTransaction(database, update, options)
    next.interruption = null
    next.attempts = 0
    return firestore.runTransaction(
      database,
      async (transaction) => {
        const result = await update(transaction)
        next.attempts += 1
        if (next.attempts === 1) await interruption()
        return result
      },
      options,
    )
  }
  return { ...firestore, runTransaction }
})

afterEach(shutDownDevices)

/** Sends `turn`, and has `other` happen after it has read the auction and before it is stored. */
async function interrupted(turn: () => Promise<Submitted>, other: () => Promise<Submitted>): Promise<Submitted> {
  next.interruption = async () => expect(await other()).toEqual({ ok: true })
  const sent = await turn()
  // The interrupted attempt, then the rerun.
  expect(next.attempts).toBe(2)
  return sent
}

const movedOn = { ok: false, reason: 'The auction moved on before that reached it. Look at where it stands now.' }

/** Each test runs on a device that has the auction open and on one that does not. */
const DEVICES: [string, (device: OpenAuction, turns: number) => Promise<unknown>][] = [
  [
    'showing the auction',
    (device, turns) => openOn(device, (view) => view.auction.stage === 'bidding' && turnsTaken(turns)(view)),
  ],
  ['not showing it', async () => {}],
]

describe.each(DEVICES)('a rerun on a device %s', (_name, look) => {
  it('does not move the admin’s bid for one player to the next', async () => {
    const { onAdminDevice, onDadsDevice, onMikesDevice, dad } = await auctionWithDadAndMike()
    await look(onAdminDevice, 0)

    // $7 from Mike would be a legal bid on top of Dad's $5.
    const sent = await interrupted(
      () => onAdminDevice.bid(7),
      () => onDadsDevice.bid(5),
    )

    expect(sent).toEqual({ ok: false, reason: "It is Mike's turn, not Dad's." })
    const seen = await auctionOn(onMikesDevice, turnsTaken(1))
    expect(seen.auction.history).toEqual([
      { type: 'bid', lotId: LOTS_2026[0], playerId: dad.id, amount: 5, byAdmin: false },
    ])
  })

  it('does not turn the admin’s pass for another player into a pass of their own', async () => {
    const { onAdminDevice, onDadsDevice, onMikesDevice, mike } = await auctionWithDadAndMike()
    await auctionOn(onAdminDevice)
    onAdminDevice.choosePlayer(mike.id)
    await look(onAdminDevice, 0)

    const sent = await interrupted(
      () => onAdminDevice.pass(),
      () => onDadsDevice.bid(5),
    )

    expect(sent).toEqual({ ok: false, reason: "It is Mike's turn, not Dad's." })
    const seen = await auctionOn(onMikesDevice, turnsTaken(1))
    expect(seen.auction.sold).toEqual([])
  })

  it('does not take a second turn for a player whose turn comes straight back', async () => {
    // Dad spends all he has on the first lot, so only Mike can open the second.
    const { auctionId, onDadsDevice, onMikesDevice, mike } = await auctionWithDadAndMike(10)
    await onDadsDevice.bid(10)
    const onMikesLaptop = connectDevice(startDevice()).openAuction(auctionId)
    await auctionOn(onMikesLaptop)
    onMikesLaptop.choosePlayer(mike.id)
    await look(onMikesLaptop, 1)

    const sent = await interrupted(
      () => onMikesLaptop.pass(),
      () => onMikesDevice.pass(),
    )

    expect(sent).toEqual(movedOn)
    const seen = await auctionOn(onDadsDevice, turnsTaken(2))
    expect(seen.auction.history.filter((entry) => entry.type === 'passed')).toHaveLength(1)
    expect(seen.auction.bidding?.turnPlayerId).toBe(mike.id)
  })

  it('does not undo a second turn', async () => {
    const { auctionId, adminKey, onAdminDevice, onDadsDevice, onMikesDevice, dad } = await auctionWithDadAndMike()
    await onDadsDevice.bid(5)
    await onMikesDevice.bid(60)
    const onDevelopersLaptop = connectDevice(startDevice()).openAuction(auctionId, adminKey)
    await auctionOn(onDevelopersLaptop)
    await look(onAdminDevice, 2)

    const sent = await interrupted(
      () => onAdminDevice.submit({ type: 'undone' }),
      () => onDevelopersLaptop.submit({ type: 'undone' }),
    )

    expect(sent).toEqual(movedOn)
    const seen = await auctionOn(onMikesDevice, (view) => view.auction.lastUndone !== null)
    expect(seen.auction.bidding?.highBid).toEqual({ playerId: dad.id, amount: 5 })
  })
})

describe('a rerun of a join', () => {
  it('still lets the player in', async () => {
    const { auctionId } = await createdAuction()
    const onDadsDevice = connectDevice(startDevice()).openAuction(auctionId)
    const onMikesDevice = connectDevice(startDevice()).openAuction(auctionId)
    await openOn(onDadsDevice)

    const joined = await interrupted(
      () => onDadsDevice.join('Dad'),
      () => onMikesDevice.join('Mike'),
    )

    expect(joined).toEqual({ ok: true })
    const seen = await auctionOn(onDadsDevice, (view) => view.auction.players.length === 2)
    expect(names(seen)).toEqual(['Mike', 'Dad'])
    expect(seen.me.player?.name).toBe('Dad')
  })
})
