// What the bid and pass controls say. The ones the admin gets for another
// player are worded so they cannot be mistaken for the admin's own.

import type { TurnTaker } from '../../connection/connection'
import type { Bidding } from '../../rules/auction'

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
