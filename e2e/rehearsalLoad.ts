import assert from 'node:assert/strict'
import { doc, getDocFromServer, setDoc } from 'firebase/firestore'
import { connectDevice, type OpenAuction, type OpenView } from '../src/connection/connection'
import { auctionFrom, judge, type Action, type Auction } from '../src/rules/auction'
import { shutDownDevices, startDevice } from '../src/testing/devices'
import { LOTS_2026 } from '../src/testing/lots'
import { auctionOn } from '../src/testing/watching'

const PLAYERS = 14
const STARTING_BALANCE = 1000
const LOTS_SOLD = 45
const CATCH_UP_MS = 10_000

const stopListening: (() => void)[] = []

interface StoredAuction {
  actions: Action[]
  adminKey: string
}

interface Table {
  name: string
  auctionId: string
  adminKey: string
  expected: Action[]
  devices: Map<string, OpenAuction>
}

export async function startLoad() {
  if (!/^127\.0\.0\.1:\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST ?? '')) {
    throw new Error('The rehearsal load requires the local Firestore emulator.')
  }
  const { firestore } = startDevice()
  const saved = (table: Table) => doc(firestore, 'auctions', table.auctionId)

  const tables = ['A', 'B', 'C', 'D', 'E'].map((letter, index): Table => ({
    name: `Rehearsal ${letter}`,
    auctionId: crypto.randomUUID(),
    adminKey: crypto.randomUUID(),
    expected: seededActions(letter, index + 1),
    devices: new Map(),
  }))
  const [foreground, ...background] = tables

  const { players, bidding, sold } = auctionFrom(foreground.expected, LOTS_2026)
  const openerSeat = players.findIndex((player) => player.id === bidding?.turnPlayerId)
  assert.equal(sold.length, LOTS_SOLD)
  assert(openerSeat >= 0)
  const opener = players[openerSeat]
  const nextPlayer = players[(openerSeat + 1) % PLAYERS]

  await Promise.all(
    tables.map(table => setDoc(saved(table), { actions: table.expected, adminKey: table.adminKey })),
  )
  await Promise.all([
    subscribePlayers(foreground, players.map((player) => player.id).filter((id) => id !== opener.id && id !== nextPlayer.id)),
    ...background.map((table) => subscribePlayers(table, auctionFrom(table.expected, LOTS_2026).players.map((player) => player.id))),
  ])
  async function advance(): Promise<void> {
    await Promise.all(background.map(bidAndWaitForTable))
  }

  async function verify(bidCount: number, personalBid: number, sales: number): Promise<void> {
    const bids = Array.from({ length: bidCount }, (_, index): Action => ({
      type: 'bid', playerId: players[(openerSeat + index) % PLAYERS].id, amount: index + 1, byAdmin: index + 1 !== personalBid,
    }))
    const passes = Array.from({ length: PLAYERS - 1 }, (_, index): Action => ({
      type: 'passed', playerId: players[(openerSeat + bidCount + index) % PLAYERS].id, byAdmin: true,
    }))
    foreground.expected.push(...bids, { type: 'undone' }, bids[bidCount - 1], ...passes)
    for (let sale = 1; sale < sales; sale++) {
      foreground.expected.push({ type: 'undone' }, passes[passes.length - 1])
    }
    const measured = await Promise.all(
      tables.map(async (table) => {
        const { actions, adminKey } = (await getDocFromServer(saved(table))).data() as StoredAuction
        assert(adminKey === table.adminKey, `${table.name} has another auction's admin key`)
        assert.deepEqual(actions, table.expected, `${table.name} does not hold its own actions`)
        const auction = replayedLegally(actions)
        checkMoneyAndLots(table.name, auction)
        for (const [id, device] of table.devices) {
          const view = device.current()
          assert(view.status === 'open')
          assert.equal(view.me.player?.id, id)
          assert.deepEqual(view.auction, auction, `${table.name} diverged on ${id}`)
        }
        if (table === foreground) {
          assert.equal(auction.sold.length, LOTS_SOLD + 1)
          assert.deepEqual(auction.sold.at(-1), {
            lotId: LOTS_2026[LOTS_SOLD], price: bidCount, playerId: players[(openerSeat + bidCount - 1) % PLAYERS].id,
          })
        }
        return { name: table.name, actions: actions.length, bytes: Buffer.byteLength(JSON.stringify({ actions, adminKey })) }
      }),
    )
    const largest = measured.reduce((most, next) => (next.bytes > most.bytes ? next : most))
    console.log(
      `Largest saved auction: ${largest.name}, ${largest.actions} actions, ` +
        `${largest.bytes} bytes as UTF-8 JSON`,
    )
  }

  return {
    auctionId: foreground.auctionId,
    adminKey: foreground.adminKey,
    opener: opener.name,
    nextPlayer: nextPlayer.name,
    lotNumber: sold.length + 1,
    playerCount: PLAYERS,
    async logs() {
      return Promise.all(tables.map(async table => ({
        name: table.name, actions: (await getDocFromServer(saved(table))).get('actions'),
      })))
    },
    advance,
    verify,
  }
}

export async function stopLoad(): Promise<void> {
  for (const stop of stopListening.splice(0)) stop()
  await shutDownDevices()
}

function seededActions(letter: string, price: number): Action[] {
  const actions: Action[] = [
    { type: 'created', name: `Rehearsal ${letter}`, startingBalance: STARTING_BALANCE, tournamentYear: 2026 },
  ]
  for (let number = 1; number <= PLAYERS; number++) {
    actions.push({ type: 'joined', name: letter + String(number).padStart(2, '0') })
  }
  actions.push({ type: 'started' })
  const { players } = auctionFrom(actions, LOTS_2026)
  for (let lot = 0; lot < LOTS_SOLD; lot++) {
    for (let turn = 0; turn <= PLAYERS; turn++) {
      const playerId = players[(lot + turn) % PLAYERS].id
      actions.push(
        turn === 1
          ? { type: 'bid', playerId, amount: price, byAdmin: false }
          : { type: 'passed', playerId, byAdmin: false },
      )
    }
  }
  return actions
}

function replayedLegally(actions: Action[]): Auction {
  actions.forEach((action, index) => {
    const verdict = judge(actions.slice(0, index), action, LOTS_2026)
    if (!verdict.legal) throw new Error(`Action ${index + 1} (${action.type}) is illegal: ${verdict.reason}`)
  })
  return auctionFrom(actions, LOTS_2026)
}

async function subscribePlayers(table: Table, playerIds: string[]): Promise<void> {
  for (const id of playerIds) table.devices.set(id, connectDevice(startDevice()).openAuction(table.auctionId))
  await Promise.all(
    [...table.devices].map(async ([id, device]) => {
      stopListening.push(device.subscribe(() => {}))
      await caughtUp(table, auctionOn(device))
      device.choosePlayer(id)
    }),
  )
}

async function bidAndWaitForTable(table: Table): Promise<void> {
  const { bidding } = auctionFrom(table.expected, LOTS_2026)
  assert(bidding, `${table.name} has no lot to bid on`)
  const { turnPlayerId: playerId, minimumBid: amount } = bidding
  const sent = await table.devices.get(playerId)!.bid(amount)
  if (!sent.ok) throw new Error(`${table.name} refused $${amount} from ${playerId}: ${sent.reason}`)
  table.expected.push({ type: 'bid', playerId, amount, byAdmin: false })

  const hasTheBid = ({ auction }: OpenView) =>
    auction.name === table.name &&
    auction.bidding?.highBid?.playerId === playerId &&
    auction.bidding.highBid.amount === amount
  await caughtUp(table, Promise.all([...table.devices.values()].map((device) => auctionOn(device, hasTheBid))))
}

async function caughtUp(table: Table, seen: Promise<unknown>): Promise<void> {
  let timer: NodeJS.Timeout | undefined
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`A device in ${table.name} had not caught up after ${CATCH_UP_MS} ms`)),
      CATCH_UP_MS,
    )
  })
  try {
    await Promise.race([seen, late])
  } finally {
    clearTimeout(timer)
  }
}

function checkMoneyAndLots(name: string, { players, sold }: Auction): void {
  const owned = players.flatMap((player) => player.lots.map((lot) => lot.lotId))
  assert.deepEqual(owned.sort(), LOTS_2026.slice(0, sold.length).sort(), `${name} has a lot without exactly one owner`)
  for (const player of players) {
    const spent = player.lots.reduce((sum, lot) => sum + lot.price, 0)
    assert(player.balance >= 0, `${player.name} has a negative balance`)
    assert.equal(player.balance + spent, STARTING_BALANCE, `${player.name}'s balance and spending do not add up`)
  }
}
