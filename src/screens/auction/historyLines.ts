// The auction's history put into words, one line for each bid, pass and sale.
// A bid or pass the admin entered for a player says so.

import type { HistoryEntry, Player } from '../../rules/auction'

export interface HistoryLine {
  text: string
  /** True for a bid or pass the admin entered for the player. */
  byAdmin: boolean
  lotId: string
}

/** The history in words, the oldest line first. `nameOfLot` gives the name to show for a lot ID. */
export function historyLines(
  auction: { players: readonly Player[]; history: readonly HistoryEntry[] },
  nameOfLot: (lotId: string) => string,
): HistoryLine[] {
  const nameOf = (playerId: string) => auction.players.find((player) => player.id === playerId)?.name ?? 'Someone'
  const entered = (byAdmin: boolean) => (byAdmin ? ', entered by the admin' : '')

  return auction.history.map((entry): HistoryLine => {
    const who = nameOf(entry.playerId)
    switch (entry.type) {
      case 'bid':
        return { text: `${who} bid $${entry.amount}${entered(entry.byAdmin)}`, byAdmin: entry.byAdmin, lotId: entry.lotId }
      case 'passed':
        return { text: `${who} passed${entered(entry.byAdmin)}`, byAdmin: entry.byAdmin, lotId: entry.lotId }
      case 'sold':
        return { text: `${who} won ${nameOfLot(entry.lotId)} for $${entry.price}`, byAdmin: false, lotId: entry.lotId }
    }
  })
}
