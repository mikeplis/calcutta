// The auction's history put into words, one line for each bid, pass and sale.
// A bid or pass the admin entered for a player says so.

import type { HistoryEntry, Player } from '../../rules/auction'

export interface HistoryLine {
  type: HistoryEntry['type']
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
        return { type: 'bid', text: `${who} bid $${entry.amount}${entered(entry.byAdmin)}`, byAdmin: entry.byAdmin, lotId: entry.lotId }
      case 'passed':
        return { type: 'passed', text: `${who} passed${entered(entry.byAdmin)}`, byAdmin: entry.byAdmin, lotId: entry.lotId }
      case 'sold':
        return { type: 'sold', text: `${who} won ${nameOfLot(entry.lotId)} for $${entry.price}`, byAdmin: false, lotId: entry.lotId }
    }
  })
}

/** The bids and passes made on one lot, the oldest first. */
export interface LotTurns {
  lotId: string
  lines: HistoryLine[]
}

/**
 * The bids and passes split by lot, in the order the lots came up. Sales are
 * left out: the list of sold lots already gives each lot's owner and price.
 */
export function turnsByLot(lines: readonly HistoryLine[]): LotTurns[] {
  const lots: LotTurns[] = []
  for (const line of lines) {
    if (line.type === 'sold') continue
    const latest = lots.at(-1)
    if (latest?.lotId === line.lotId) latest.lines.push(line)
    else lots.push({ lotId: line.lotId, lines: [line] })
  }
  return lots
}
