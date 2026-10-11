import type { Player } from '../../rules/auction'

/** The name of the player with this ID. Every ID in an auction is a player's, so the fallback is never seen. */
export function nameOf(players: readonly Player[], playerId: string | undefined): string {
  return players.find((player) => player.id === playerId)?.name ?? 'Someone'
}
