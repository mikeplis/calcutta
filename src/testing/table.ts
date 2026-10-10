// A table of players for the rules tests (seam 1). A rules test is a list of
// actions followed by what the auction looks like, and these let both halves
// be written with players' names: `[...table(3), bid('Dad', 5), pass('Mike')]`
// and then `after(actions).turn` is `'Sue'`.

import { auctionFrom, type Action, type Auction } from '../rules/auction'

/** The players, in the order they join. That order is the rotation. */
export const ROTATION = ['Dad', 'Mike', 'Sue', 'Bob', 'Ann'] as const
export type Name = (typeof ROTATION)[number]

/** The lots a test sells unless it says otherwise, in selling order. */
export const LOTS = ['east-14-15-16', 'east-12-13', 'east-11']

export const id = (name: Name) => `player-${ROTATION.indexOf(name) + 1}`

/** A started auction with the first `players` of the rotation, each with `startingBalance`. */
export function table(players: number, startingBalance = 100): Action[] {
  return [
    { type: 'created', name: 'Plis family', startingBalance, tournamentYear: 2026 },
    ...ROTATION.slice(0, players).map((name): Action => ({ type: 'joined', name })),
    { type: 'started' },
  ]
}

export const bid = (name: Name, amount: number): Action => ({
  type: 'bid',
  playerId: id(name),
  amount,
  byAdmin: false,
})

export const pass = (name: Name): Action => ({ type: 'passed', playerId: id(name), byAdmin: false })

function nameOf(auction: Auction, playerId: string): string {
  return auction.players.find((player) => player.id === playerId)?.name ?? `nobody (${playerId})`
}

/** The auction after `actions`, with every player given by name. */
export function after(actions: readonly Action[], lots: readonly string[] = LOTS) {
  const auction = auctionFrom(actions, lots)
  const { bidding } = auction
  return {
    stage: auction.stage,
    lot: bidding?.lotId ?? null,
    highBid: bidding?.highBid ? `${nameOf(auction, bidding.highBid.playerId)} $${bidding.highBid.amount}` : null,
    turn: bidding ? nameOf(auction, bidding.turnPlayerId) : null,
    minimumBid: bidding?.minimumBid ?? null,
    out: bidding?.outPlayerIds.map((playerId) => nameOf(auction, playerId)) ?? null,
    balances: Object.fromEntries(auction.players.map((player) => [player.name, player.balance])),
    owned: Object.fromEntries(
      auction.players.map((player) => [player.name, player.lots.map((lot) => `${lot.lotId} $${lot.price}`)]),
    ),
    sold: auction.sold.map((lot) => `${lot.lotId} to ${nameOf(auction, lot.playerId)} for $${lot.price}`),
  }
}

/** What `judge` says of an action it refuses. */
export const refused = (reason: string) => ({ legal: false, reason })

/** What `judge` says of an action it allows. */
export const allowed = { legal: true }
