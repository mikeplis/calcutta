import type { Player, Undone } from '../../rules/auction'
import { nameOf } from './names'

/** A bid or pass in a few words that say whose it was: "Dad's $5 bid", "Mike's pass". */
export function turnInWords(turn: Undone['action'], players: readonly Player[]): string {
  const name = nameOf(players, turn.playerId)
  return turn.type === 'bid' ? `${name}'s $${turn.amount} bid` : `${name}'s pass`
}
