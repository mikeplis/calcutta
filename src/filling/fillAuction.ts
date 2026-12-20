// Fills an auction: makes one with players in it and sells every lot, so the
// results and the leaderboard can be checked without bidding by hand. The app
// never does this. `npm run fill-auction` does (scripts/fill-auction.ts).
//
// `filledAuction` decides everything and touches nothing: it gives the whole
// list of actions. `fillAuction` sends that list through the auction
// connection, one ordinary action at a time, as the admin's device would.

import { bracketFor } from '../bracket/bracket'
import type { Connection, OpenAuction, Submitted, SubmittedAction } from '../connection/connection'
import {
  auctionFrom,
  DEFAULT_STARTING_BALANCE,
  FEWEST_PLAYERS_TO_START,
  judge,
  type Action,
  type Auction,
  type Bidding,
  type Player,
} from '../rules/auction'

export interface AuctionToFill {
  /** How many players to put in. */
  players: number
  tournamentYear: number
  /** The IDs of the lots to sell, in selling order. */
  lots: readonly string[]
  /** Left out, it is the default starting balance. */
  startingBalance?: number
  /** Left out, the auction is named after its players and year. */
  name?: string
  /** The same seed gives the same auction. */
  seed?: number
}

// prettier-ignore
const NAMES = [
  'Dad', 'Mike', 'Sue', 'Bob', 'Ann', 'Tom', 'Kate', 'Joe',
  'Meg', 'Dan', 'Liz', 'Sam', 'Jen', 'Pat', 'Amy', 'Rob',
]

/** The share of all the money that the players are meant to spend between them. */
const SHARE_SPENT = 0.9

/** How often a second player bids a lot up before it sells. */
const CHANCE_OF_A_RIVAL = 0.8

type Turn = Extract<Action, { type: 'bid' | 'passed' }>

/** The actions a fill is made of. */
type FillAction = Extract<Action, { type: 'created' }> | SubmittedAction | Turn

/** How one lot is meant to go. */
interface Sale {
  winnerId: string
  price: number
  /**
   * A player who bids `bid` before the winner's last bid, if the price leaves
   * room for one. `openedAt` is what the winner opens at if it falls to them
   * to open. It is less than `bid`, which is less than the price.
   */
  rival: { playerId: string; bid: number; openedAt: number } | null
}

/**
 * The actions of a complete auction, from its creation to the sale of its last
 * lot. The admin adds every player and enters every bid and pass for them, so
 * one admin device can submit them all. Prices and owners vary, and the richer
 * a player is the likelier they are to win the next lot.
 */
export function filledAuction(toFill: AuctionToFill): FillAction[] {
  const { players, tournamentYear, lots, startingBalance = DEFAULT_STARTING_BALANCE, seed = 1 } = toFill
  if (!Number.isInteger(players) || players < FEWEST_PLAYERS_TO_START) {
    throw new Error(`An auction needs at least ${FEWEST_PLAYERS_TO_START} players.`)
  }
  if (lots.length === 0) throw new Error(`There are no lots to sell for ${tournamentYear}.`)
  const money = players * startingBalance
  if (money < lots.length) {
    throw new Error(
      `There is not enough money to sell every lot: $${money} between the players and ${lots.length} lots.`,
    )
  }

  const random = randomFrom(seed)
  const actions: FillAction[] = [
    {
      type: 'created',
      name: toFill.name ?? `Filled auction, ${players} players, ${tournamentYear}`,
      startingBalance,
      tournamentYear,
    },
  ]
  for (let seat = 0; seat < players; seat++) actions.push({ type: 'added', name: NAMES[seat] ?? `Player ${seat + 1}` })
  actions.push({ type: 'started' })

  // Each lot's share of the money to be spent. Most are small and a few are large.
  const shares = lots.map(() => 0.3 + 3 * random() ** 2)
  const allShares = shares.reduce((sum, share) => sum + share, 0)

  for (const [index, lotId] of lots.entries()) {
    let auction = auctionFrom(actions, lots)
    const wanted = Math.round((shares[index] / allShares) * SHARE_SPENT * money)
    const sale = planSale(auction, wanted, lots.length - index - 1, random)
    while (auction.bidding?.lotId === lotId) {
      const turn = turnTaken(auction.bidding, sale)
      const verdict = judge(actions, turn, lots)
      // The plan above keeps every turn legal. This is here so a mistake in it stops the fill.
      if (!verdict.legal) throw new Error(`The fill made a turn the rules refuse: ${verdict.reason}`)
      actions.push(turn)
      auction = auctionFrom(actions, lots)
    }
  }
  return actions
}

/**
 * Who gets the next lot and for how much, as near `wanted` dollars as the
 * money allows. It leaves at least a dollar for each of the `lotsAfter` this
 * one, so the auction cannot run out of money before it runs out of lots.
 */
function planSale(auction: Auction, wanted: number, lotsAfter: number, random: () => number): Sale {
  const money = auction.players.reduce((sum, player) => sum + player.balance, 0)
  const asked = Math.max(1, Math.min(wanted, money - lotsAfter))
  const able = auction.players.filter((player) => player.balance >= asked)
  const winner =
    able.length > 0
      ? chosenByBalance(able, random)
      : auction.players.reduce((richest, player) => (player.balance > richest.balance ? player : richest))
  const price = Math.min(asked, winner.balance)

  // A rival needs room to bid above an opening bid and below the price.
  const rivals = auction.players.filter((player) => player.id !== winner.id && player.balance >= 2)
  if (price < 3 || rivals.length === 0 || random() >= CHANCE_OF_A_RIVAL) {
    return { winnerId: winner.id, price, rival: null }
  }
  const rival = rivals[whole(random, 0, rivals.length - 1)]
  const bid = whole(random, 2, Math.min(price - 1, rival.balance))
  return { winnerId: winner.id, price, rival: { playerId: rival.id, bid, openedAt: whole(random, 1, bid - 1) } }
}

/**
 * What the player whose turn it is does. The rival bids once, the winner bids
 * the price as soon as there is a bid to beat, and everyone else passes.
 */
function turnTaken(bidding: Bidding, sale: Sale): Turn {
  const playerId = bidding.turnPlayerId
  const { rival } = sale
  if (playerId === sale.winnerId) {
    // With a rival still to bid, the winner opens low to leave them room.
    const amount = bidding.highBid === null && rival !== null ? rival.openedAt : sale.price
    return { type: 'bid', playerId, amount, byAdmin: true }
  }
  if (playerId === rival?.playerId && (bidding.highBid?.amount ?? 0) < rival.bid) {
    return { type: 'bid', playerId, amount: rival.bid, byAdmin: true }
  }
  return { type: 'passed', playerId, byAdmin: true }
}

/** One of `players`, a player with twice the balance being twice as likely. */
function chosenByBalance(players: readonly Player[], random: () => number): Player {
  let left = random() * players.reduce((sum, player) => sum + player.balance, 0)
  for (const player of players) {
    left -= player.balance
    if (left < 0) return player
  }
  return players[players.length - 1]
}

/** A whole number from `least` to `most`, both included. */
function whole(random: () => number, least: number, most: number): number {
  return least + Math.floor(random() * (most - least + 1))
}

/** Numbers from 0 up to but not including 1, the same run for the same seed (mulberry32). */
function randomFrom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = state
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

export interface Filled {
  auctionId: string
  /** The key that goes in the admin link. */
  adminKey: string
  /** How many actions the auction is made of. */
  actions: number
}

/**
 * Creates an auction for `tournamentYear` through `connection`, adds `players`
 * players and sells every lot of that year's bracket. Every action goes
 * through the connection as the admin's would, so the rules judge each one.
 * `onProgress` is told how many of the actions are in after each.
 */
export async function fillAuction(
  connection: Connection,
  toFill: Pick<AuctionToFill, 'players' | 'tournamentYear' | 'seed'>,
  onProgress: (done: number, of: number) => void = () => {},
): Promise<Filled> {
  const bracket = bracketFor(toFill.tournamentYear)
  if (bracket === undefined) throw new Error(`There is no bracket for ${toFill.tournamentYear}.`)
  const actions = filledAuction({ ...toFill, lots: bracket.lots.map((lot) => lot.id) })

  const [first] = actions
  if (first.type !== 'created') throw new Error('The fill did not begin by creating the auction.')
  const created = await connection.createAuction(first)
  if (!created.ok) throw new Error(`Could not create the auction: ${created.reason}`)
  onProgress(1, actions.length)

  const auction = connection.openAuction(created.auctionId)
  for (const [index, action] of actions.entries()) {
    if (action.type === 'created') continue
    const sent = await sendOn(auction, action)
    if (!sent.ok) {
      throw new Error(`Action ${index + 1} of ${actions.length} (${action.type}) was refused: ${sent.reason}`)
    }
    onProgress(index + 1, actions.length)
  }
  return { auctionId: created.auctionId, adminKey: created.adminKey, actions: actions.length }
}

/** The connection works out who a turn is for. On the admin's device that is whoever's turn it is, as planned. */
function sendOn(auction: OpenAuction, action: SubmittedAction | Turn): Promise<Submitted> {
  if (action.type === 'bid') return auction.bid(action.amount)
  if (action.type === 'passed') return auction.pass()
  return auction.submit(action)
}
