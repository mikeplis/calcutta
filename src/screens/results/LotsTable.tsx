import { lotName, teamsInEntry, type Lot } from '../../bracket/bracket'
import type { LotOutcome } from '../../rules/outcome'
import { Section } from '../components/ui'

/** Every lot of the auction in selling order, with its teams, its owner and what they paid. */
export function LotsTable(props: { lots: LotOutcome[]; bracketLots: Lot[] }) {
  const sold = props.lots.filter((lot) => lot.owner !== null).length
  const title = sold === props.lots.length ? `Lots (${sold})` : `Lots (${sold} of ${props.lots.length} sold)`

  return (
    <Section title={title}>
      <table className="w-full text-left">
        <thead className="text-xs tracking-wide text-slate-500 uppercase">
          <tr>
            <th scope="col" className="pb-2 font-medium">
              Lot
            </th>
            <th scope="col" className="pb-2 pl-3 font-medium">
              Owner
            </th>
            <th scope="col" className="pb-2 pl-3 text-right font-medium">
              Price
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {props.lots.map((lot) => (
            <tr key={lot.lotId} className="align-top">
              <td className="py-3">
                <LotAndTeams lotId={lot.lotId} lot={props.bracketLots.find((each) => each.id === lot.lotId)} />
              </td>
              {/* A lot goes unsold only if every player ran out of money before it came up. */}
              <td className={`py-3 pl-3 break-words ${lot.owner === null ? 'text-slate-500' : ''}`}>
                {lot.owner?.name ?? 'Unsold'}
              </td>
              <td className="py-3 pl-3 text-right tabular-nums">{lot.price === null ? '' : `$${lot.price}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  )
}

function LotAndTeams(props: { lotId: string; lot: Lot | undefined }) {
  const { lot } = props
  if (lot === undefined) return <span className="text-sm font-semibold text-slate-300">{props.lotId}</span>

  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-semibold text-slate-300">{lotName(lot)}</span>
      <ul className="flex flex-col gap-0.5 text-sm">
        {lot.entries.map((entry) => {
          const teams = teamsInEntry(entry)
          return (
            <li key={teams[0].id} className="flex gap-2">
              <span className="w-5 shrink-0 text-right text-slate-400 tabular-nums">{teams[0].seed}</span>
              {/* A play-in slot's owner ends up with whichever of its two teams wins the play-in game. */}
              <span className="min-w-0 break-words">{teams.map((team) => team.name).join(' or ')}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
