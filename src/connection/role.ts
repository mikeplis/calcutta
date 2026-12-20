// What a device is in an auction, and what it may do there. Pure.
//
// The auction connection uses this one answer twice: to tell the screens what
// to draw, and inside the transaction to decide what to accept. A device's
// role comes from its own memory (ADR 0002) and is never stored on the auction.

import type { Auction, Player } from '../rules/auction'

/** What a device remembers about one auction. */
export interface Remembered {
  playerId: string | null
  spectator: boolean
  adminKey: string | null
}

/** The player a device bids and passes for. */
export interface TurnTaker {
  player: Player
  /** True when the admin is acting as this player. False on a player's own turn, the admin's included. */
  byAdmin: boolean
}

/** Who this device is in one auction, and what that lets it do. */
export interface Me {
  /** The player this device is, or null if it is not one. */
  player: Player | null
  /** True once the device has chosen to watch. A spectator is never a player. */
  isSpectator: boolean
  /** True when the key this device remembers is the auction's own. */
  isAdmin: boolean
  /** Held by admin devices only. It goes in the admin link. */
  adminKey: string | null
  /**
   * Who this device can bid or pass for now, or null if nobody. A player takes
   * their own turn. An admin device can take every turn: its own player's as
   * themselves, and any other player's as the admin acting as them.
   */
  turnTaker: TurnTaker | null
  /** True when it is this device's own player's turn. False when the admin can only take it for someone else. */
  isMyTurn: boolean
  /**
   * True when the device should be asked which player it is. After Start an
   * admin is not asked, because they may be running the auction without
   * playing. Nobody is asked once the auction is complete.
   */
  mustChooseWhoYouAre: boolean
}

/** The role of a device that remembers `device`, in an auction whose own admin key is `adminKey`. */
export function roleOf(device: Remembered, auction: Auction, adminKey: string): Me {
  const player = auction.players.find((candidate) => candidate.id === device.playerId) ?? null
  const isSpectator = device.spectator && player === null
  const isAdmin = device.adminKey === adminKey
  const whoseTurn = auction.players.find((candidate) => candidate.id === auction.bidding?.turnPlayerId) ?? null
  const isMyTurn = whoseTurn !== null && whoseTurn === player
  const isNobody = player === null && !isSpectator
  return {
    player,
    isSpectator,
    isAdmin,
    adminKey: isAdmin ? adminKey : null,
    turnTaker: whoseTurn !== null && (isMyTurn || isAdmin) ? { player: whoseTurn, byAdmin: !isMyTurn } : null,
    isMyTurn,
    mustChooseWhoYouAre: isNobody && (auction.stage === 'lobby' || (auction.stage === 'bidding' && !isAdmin)),
  }
}
