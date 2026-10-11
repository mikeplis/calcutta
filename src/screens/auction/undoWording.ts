import type { Player, Undone } from '../../rules/auction'

/** A bid or pass in a few words that say whose it was: "Dad's $5 bid", "Mike's pass". */
export function turnInWords(turn: Undone['action'], players: readonly Player[]): string {
  const name = players.find((player) => player.id === turn.playerId)?.name ?? 'Someone'
  return turn.type === 'bid' ? `${name}'s $${turn.amount} bid` : `${name}'s pass`
}
