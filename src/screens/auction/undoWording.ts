import type { Auction, Player, Undone } from '../../rules/auction'
import { nameOf } from './names'

/** A bid or pass in a few words that say whose it was: "Dad's $5 bid", "Mike's pass". */
export function turnInWords(turn: Undone['action'], players: readonly Player[]): string {
  const name = nameOf(players, turn.playerId)
  return turn.type === 'bid' ? `${name}'s $${turn.amount} bid` : `${name}'s pass`
}

/**
 * What the Undo button says it will take back, which is what the rules will
 * undo: "Undo Dad's $5 bid", or "Undo Mike's pass, which sold East 14/15/16
 * to Dad" when that turn sold a lot.
 */
export function undoLabel(auction: Pick<Auction, 'undoable' | 'players'>, nameOfLot: (lotId: string) => string): string {
  const { undoable, players } = auction
  if (undoable === null) return 'Nothing to undo'
  const turn = `Undo ${turnInWords(undoable.action, players)}`
  if (undoable.sale === null) return turn
  return `${turn}, which sold ${nameOfLot(undoable.sale.lotId)} to ${nameOf(players, undoable.sale.playerId)}`
}
