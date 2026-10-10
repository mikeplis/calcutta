import type { Leaderboard } from '../../leaderboard/leaderboard'
import { Section } from '../components/ui'
import { TeamName } from './LeaderboardSection'

/**
 * The race for the second prize: the teams still alive with their owners,
 * and the champion owner once the tournament has a winner.
 */
export function StillAliveSection(props: { stillAlive: Leaderboard['stillAlive']; champion: Leaderboard['champion'] }) {
  const { stillAlive, champion } = props
  return (
    <Section title={champion === null ? `Still alive (${stillAlive.length})` : 'Champion owner'}>
      {champion !== null && (
        <div className="rounded-lg border border-amber-700 bg-amber-950/60 px-3 py-3">
          {/* The team that won can have gone unsold, if every player ran out of money before its lot. */}
          <p className="text-lg font-semibold break-words text-amber-200">{champion.owner?.name ?? 'Nobody'}</p>
          <p className="text-sm text-amber-100/80">
            {champion.team.name} won the tournament
            {champion.owner === null ? ', and nobody owns it.' : '.'}
          </p>
        </div>
      )}
      {champion === null && (
        <ul className="flex flex-col divide-y divide-slate-800 text-sm">
          {stillAlive.map((standing) => (
            <li key={standing.teams[0].id} className="flex items-baseline gap-2 py-2">
              <span className="w-5 shrink-0 text-right text-slate-400 tabular-nums">{standing.seed}</span>
              <span className="min-w-0 flex-1 break-words">
                <TeamName standing={standing} />
              </span>
              <span className={`max-w-[45%] text-right break-words ${standing.owner === null ? 'text-slate-500' : ''}`}>
                {standing.owner?.name ?? 'Unsold'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
