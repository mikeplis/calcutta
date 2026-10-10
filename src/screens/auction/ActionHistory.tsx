import { bracketFor, lotName } from '../../bracket/bracket'
import type { Auction } from '../../rules/auction'
import { Section } from '../components/ui'
import { historyLines } from './historyLines'

/**
 * Every bid, pass and sale so far, the most recent first. A bid or pass the
 * admin entered for a player is marked, so nobody is surprised afterwards.
 */
export function ActionHistory(props: { auction: Auction }) {
  const { auction } = props
  const lots = bracketFor(auction.tournamentYear)?.lots ?? []
  const nameOfLot = (lotId: string) => {
    const lot = lots.find((each) => each.id === lotId)
    return lot !== undefined ? lotName(lot) : lotId
  }
  const lines = historyLines(auction, nameOfLot)
  if (lines.length === 0) return null

  return (
    <Section title="Bids and passes">
      <ol className="flex max-h-64 flex-col gap-1.5 overflow-y-auto text-sm">
        {lines
          .map((line, index) => (
            // History only grows at its end, so a line's place in it never changes.
            <li key={index} className={`break-words ${line.byAdmin ? 'text-amber-300' : 'text-slate-300'}`}>
              {line.text}
            </li>
          ))
          .reverse()}
      </ol>
    </Section>
  )
}
