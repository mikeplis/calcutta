import type { Team } from '../../bracket/bracket'

/** One team on a line: its seed, logo, name, record and conference. */
export function TeamLine(props: { team: Team }) {
  const { team } = props
  return (
    <div className="flex items-center gap-2">
      <span className="w-5 shrink-0 text-right text-sm text-slate-400 tabular-nums">{team.seed}</span>
      <img src={team.logoUrl} alt="" loading="lazy" className="size-6 shrink-0 object-contain" />
      <span className="min-w-0 flex-1 leading-tight font-medium break-words">{team.name}</span>
      <span className="max-w-[45%] shrink-0 text-right text-xs leading-tight text-slate-400">
        {team.record} · {team.conference}
      </span>
    </div>
  )
}
