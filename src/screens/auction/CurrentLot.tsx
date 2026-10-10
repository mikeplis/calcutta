import { bracketFor, lotName, type Lot, type LotEntry, type Team } from '../../bracket/bracket'

/** What kind of lot this is, when it is more than one plain team. */
function kindOf(lot: Lot): string | null {
  if (lot.entries.length > 1) return `Bundle of ${lot.entries.length}`
  if (lot.entries[0]?.kind === 'playIn') return 'Play-in slot'
  return null
}

/** The lot being sold now, with every team in it. */
export function CurrentLot(props: { tournamentYear: number; lotId: string }) {
  const lot = bracketFor(props.tournamentYear)?.lots.find((each) => each.id === props.lotId)
  if (lot === undefined) return <h2 className="text-xl font-semibold break-words">{props.lotId}</h2>
  const kind = kindOf(lot)

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="min-w-0 text-xl font-semibold break-words">{lotName(lot)}</h2>
        {kind !== null && <span className="shrink-0 text-xs tracking-wide text-slate-400 uppercase">{kind}</span>}
      </div>
      <ul className="flex flex-col gap-1.5">
        {lot.entries.map((entry) => (
          <Entry key={entry.kind === 'team' ? entry.team.id : entry.teams[0].id} entry={entry} />
        ))}
      </ul>
    </div>
  )
}

/** One place in the bracket. A play-in slot is one entry naming both of its teams. */
function Entry(props: { entry: LotEntry }) {
  const { entry } = props
  if (entry.kind === 'team') {
    return (
      <li>
        <TeamLine team={entry.team} />
      </li>
    )
  }
  return (
    <li className="flex flex-col gap-1 rounded-lg border border-amber-500/40 bg-amber-500/5 px-2 py-1.5">
      <span className="text-xs text-amber-300">Play-in slot: its owner gets whichever of these wins</span>
      {entry.teams.map((team) => (
        <TeamLine key={team.id} team={team} />
      ))}
    </li>
  )
}

function TeamLine(props: { team: Team }) {
  const { team } = props
  return (
    <div className="flex items-center gap-2">
      <span className="w-5 shrink-0 text-right text-sm text-slate-400 tabular-nums">{team.seed}</span>
      <img src={team.logoUrl} alt="" className="size-6 shrink-0 object-contain" />
      <span className="min-w-0 flex-1 leading-tight font-medium break-words">{team.name}</span>
      <span className="max-w-[45%] shrink-0 text-right text-xs leading-tight text-slate-400">
        {team.record} · {team.conference}
      </span>
    </div>
  )
}
