// Who a device may take the current turn for, and what its controls say.
//
// A player takes their own turn. The admin can also take the turn of any other
// player (acting as them). There is no mode for it: an admin device simply has
// controls on every turn, and the ones for another player are worded and
// coloured so they cannot be mistaken for the admin's own.

import type { Bidding, Player } from '../../rules/auction'

/** The player a device's controls bid and pass for. */
export interface TurnTaker {
  player: Player
  /** True when the admin is acting as this player. False on a player's own turn, the admin's included. */
  byAdmin: boolean
}

/**
 * The player this device gets bid and pass controls for, or null if it gets
 * none. Only an admin device ever gets controls for a player it is not.
 */
export function turnTakerOn(
  device: { player: Player | null; isAdmin: boolean },
  auction: { players: readonly Player[]; bidding: Bidding | null },
): TurnTaker | null {
  const { bidding } = auction
  if (bidding === null) return null
  if (device.player?.id === bidding.turnPlayerId) return { player: device.player, byAdmin: false }
  if (!device.isAdmin) return null
  const player = auction.players.find((candidate) => candidate.id === bidding.turnPlayerId)
  return player === undefined ? null : { player, byAdmin: true }
}

/** Every piece of text on the bid and pass controls. */
export interface ControlWords {
  title: string
  /** A line saying whose turn the controls take. Null on a player's own turn. */
  notice: string | null
  /** The label of the box the amount is typed in. */
  amount: string
  bid: string
  /** Shown on the bid button while the bid is being sent. */
  bidding: string
  pass: string
  /** Shown on the pass button while the pass is being sent. */
  passing: string
}

export function wordsFor(taker: TurnTaker, bidding: Bidding): ControlWords {
  const { player } = taker
  const opening = bidding.highBid === null
  // The player's limits sit next to the box: the least they may bid and the most they have.
  const limits = `minimum $${bidding.minimumBid} · balance $${player.balance}`
  if (!taker.byAdmin) {
    return {
      title: opening ? 'Your turn to open' : 'Your turn',
      notice: null,
      amount: `Your bid · ${limits}`,
      bid: opening ? 'Open' : 'Bid',
      bidding: 'Bidding…',
      pass: 'Pass',
      passing: 'Passing…',
    }
  }
  return {
    title: `Acting as ${player.name}`,
    notice: `It is ${player.name}’s turn, not yours. As the admin you can take it for them.`,
    amount: `${player.name}’s bid · ${limits}`,
    bid: `${opening ? 'Open' : 'Bid'} for ${player.name}`,
    bidding: `Bidding for ${player.name}…`,
    pass: `Pass for ${player.name}`,
    passing: `Passing for ${player.name}…`,
  }
}
