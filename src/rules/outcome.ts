// What an auction came to: who owns each lot and what each player spent. The
// results page draws this. No Firebase, no browser, no clock.
//
// This is the outcome of the selling only. Points and the leaderboard come
// from the tournament and are another module's business.

import type { Auction, Player } from './auction'

/** The player who owns a lot, as far as naming them goes. */
export interface Owner {
  id: string
  name: string
}

export function ownerFrom(player: Player): Owner {
  return { id: player.id, name: player.name }
}

/** One lot as the auction left it. */
export interface LotOutcome {
  lotId: string
  /**
   * The player who owns the lot. Null if it never sold, which happens only
   * when every player ran out of money before the last lot.
   */
  owner: Owner | null
  /** What the owner paid. Null if the lot never sold. */
  price: number | null
}

/** How one player came out of the auction. */
export interface PlayerOutcome {
  id: string
  name: string
  /** The total of the prices of the lots they own. */
  spent: number
  /** How many lots they own. */
  lots: number
  /** The balance they did not spend. It counts for nothing on the leaderboard. */
  balanceLeft: number
}

export interface AuctionOutcome {
  /** Every lot of the auction in selling order, sold or not. */
  lots: LotOutcome[]
  /** Every player, in rotation order. */
  players: PlayerOutcome[]
}

/** The outcome of `auction`, which sold `lots` (lot IDs in selling order). */
export function auctionOutcome(auction: Auction, lots: readonly string[]): AuctionOutcome {
  return {
    lots: lots.map((lotId) => {
      const sale = auction.sold.find((sold) => sold.lotId === lotId)
      const owner = auction.players.find((player) => player.id === sale?.playerId)
      if (sale === undefined || owner === undefined) return { lotId, owner: null, price: null }
      return { lotId, owner: ownerFrom(owner), price: sale.price }
    }),
    players: auction.players.map((player) => ({
      id: player.id,
      name: player.name,
      spent: player.lots.reduce((total, lot) => total + lot.price, 0),
      lots: player.lots.length,
      balanceLeft: player.balance,
    })),
  }
}
