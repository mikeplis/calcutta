// Each player's part in the bidding on the current lot, for the player list. No React
// here, so it can be tested with action lists.

import type { Bidding, Player } from '../../rules/auction'

/**
 * - `turn`: it is this player's turn. During opening that is the right to open.
 * - `highBid`: this player holds the high bid.
 * - `passed`: this player passed after the first bid and is out for the lot.
 * - `cannotBid`: this player cannot afford the minimum bid, so is out for the lot.
 * - `in`: this player can still bid and is waiting for their turn.
 */
export type PlayerStatus = 'turn' | 'highBid' | 'passed' | 'cannotBid' | 'in'

/** Every player's status on the lot being sold, by player ID. */
export function playerStatuses(players: readonly Player[], bidding: Bidding): Map<string, PlayerStatus> {
  return new Map(players.map((player) => [player.id, statusOf(player, bidding)]))
}

function statusOf(player: Player, bidding: Bidding): PlayerStatus {
  if (player.id === bidding.turnPlayerId) return 'turn'
  if (player.id === bidding.highBid?.playerId) return 'highBid'
  if (!bidding.outPlayerIds.includes(player.id)) return 'in'
  // The rules list the players who are out without saying why. A player who
  // cannot afford the minimum bid is out whether or not they also passed.
  return player.balance < bidding.minimumBid ? 'cannotBid' : 'passed'
}
