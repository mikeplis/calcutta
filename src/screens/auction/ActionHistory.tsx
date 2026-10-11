import { bracketFor, lotName } from '../../bracket/bracket'
import type { Auction } from '../../rules/auction'
import { Section } from '../components/ui'
import { historyLines, turnsByLot } from './historyLines'

/**
 * Every bid and pass so far under the lot it was made on, the most recent
 * first. A bid or pass the admin entered for a player is marked, so nobody is
 * surprised afterwards. Who won each lot and for how much is in the list of
 * sold lots, so it is not repeated here.
 */
export function ActionHistory(props: { auction: Auction }) {
  const { auction } = props
  const lots = bracketFor(auction.tournamentYear)?.lots ?? []
  const nameOfLot = (lotId: string) => {
    const lot = lots.find((each) => each.id === lotId)
    return lot !== undefined ? lotName(lot) : lotId
  }
  const turns = turnsByLot(historyLines(auction, nameOfLot))
  if (turns.length === 0) return null

  return (
    <Section title="Bids and passes">
      <ol className="flex max-h-64 flex-col gap-3 overflow-y-auto text-sm">
        {turns
          .map((lot) => (
            <li key={lot.lotId} className="flex flex-col gap-1">
              <h3 className="font-semibold break-words text-slate-400">{nameOfLot(lot.lotId)}</h3>
              <ol className="flex flex-col gap-1.5">
                {lot.lines
                  .map((line, index) => (
                    // A lot's turns only grow at the end, so a line's place among them never changes.
                    <li key={index} className={`break-words ${line.byAdmin ? 'text-amber-300' : 'text-slate-300'}`}>
                      {line.text}
                    </li>
                  ))
                  .reverse()}
              </ol>
            </li>
          ))
          .reverse()}
      </ol>
    </Section>
  )
}
