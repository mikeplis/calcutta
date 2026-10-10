import { bracketFor, lotName, teamsInEntry, type Lot, type Team } from '../../bracket/bracket'
import { Section } from './ui'

/** The lots of a tournament year in selling order, each with its teams. */
export function LotList(props: { tournamentYear: number }) {
  const bracket = bracketFor(props.tournamentYear)
  if (bracket === undefined) {
    return (
      <Section title="Lots">
        <p className="text-slate-400">There is no bracket for the {props.tournamentYear} tournament yet.</p>
      </Section>
    )
  }

  return (
    <Section title={`Lots (${bracket.lots.length})`}>
      <p className="text-sm text-slate-400">In the order they will be sold.</p>
      <ol className="flex flex-col divide-y divide-slate-800">
        {bracket.lots.map((lot, index) => (
          <LotRow key={lot.id} lot={lot} position={index + 1} />
        ))}
      </ol>
    </Section>
  )
}

function LotRow(props: { lot: Lot; position: number }) {
  const { lot } = props
  return (
    <li className="flex gap-3 py-3">
      <span className="w-6 shrink-0 text-right text-sm text-slate-500 tabular-nums">{props.position}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <span className="text-sm font-semibold text-slate-300">{lotName(lot)}</span>
        {lot.entries.map((entry) => (
          <div key={teamsInEntry(entry)[0].id} className="flex flex-col gap-1">
            {entry.kind === 'playIn' && (
              <span className="text-xs tracking-wide text-amber-400 uppercase">Play-in · winner of</span>
            )}
            {teamsInEntry(entry).map((team) => (
              <TeamLine key={team.id} team={team} />
            ))}
          </div>
        ))}
      </div>
    </li>
  )
}

function TeamLine(props: { team: Team }) {
  const { team } = props
  return (
    <div className="flex items-center gap-2">
      <img src={team.logoUrl} alt="" loading="lazy" className="size-6 shrink-0 object-contain" />
      <span className="w-5 shrink-0 text-right text-sm text-slate-400 tabular-nums">{team.seed}</span>
      <span className="min-w-0 flex-1 break-words">{team.name}</span>
      <span className="shrink-0 text-right text-xs text-slate-500">
        {team.record} · {team.conference}
      </span>
    </div>
  )
}
