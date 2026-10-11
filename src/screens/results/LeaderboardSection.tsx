import { namesOf } from '../../bracket/bracket'
import type { RankedPlayer, TeamProgress, TeamStatus } from '../../leaderboard/leaderboard'
import { Button, Section } from '../components/ui'
import { problemsInWords } from './problems'
import type { ResultsOnScreen } from './useResults'

/**
 * The leaderboard: players ranked by points, each opening to show their teams.
 * Above it, how old the results are, a Refresh button, and any problems the
 * results had.
 */
export function LeaderboardSection(props: { players: RankedPlayer[]; results: ResultsOnScreen }) {
  return (
    <Section title="Leaderboard">
      <ResultsAge results={props.results} />
      <ul className="flex flex-col divide-y divide-slate-800">
        {props.players.map((player) => (
          <li key={player.id}>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-baseline gap-3 py-3 [&::-webkit-details-marker]:hidden">
                <span className="w-8 shrink-0 text-slate-400 tabular-nums">
                  {player.tied ? `T${player.rank}` : player.rank}
                </span>
                <span className="min-w-0 flex-1 break-words">{player.name}</span>
                <span className="font-semibold tabular-nums">{player.points}</span>
                <span aria-hidden className="text-slate-500 transition group-open:rotate-90">
                  ›
                </span>
              </summary>
              <TeamsOf player={player} />
            </details>
          </li>
        ))}
      </ul>
      <p className="text-sm text-slate-400">
        A win earns the team&rsquo;s seed times the round number. T marks players tied on points.
      </p>
    </Section>
  )
}

function ResultsAge(props: { results: ResultsOnScreen }) {
  const { latest, now, refreshing, refresh } = props.results
  const problems = problemsInWords(latest?.results.errors ?? [])
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className={`text-sm ${latest?.fetchFailed ? 'text-amber-300' : 'text-slate-400'}`} role="status">
          {ageInWords(latest, now)}
        </p>
        <Button quiet busy={refreshing} busyLabel="Fetching…" onClick={refresh} className="shrink-0 px-3 py-2 text-sm">
          Refresh
        </Button>
      </div>
      {/* A report for whoever looks after the app. The README says how a developer corrects a game. */}
      {problems !== null && (
        <p role="status" className="text-sm break-words text-amber-300">
          {problems}
        </p>
      )}
    </>
  )
}

function ageInWords(latest: ResultsOnScreen['latest'], now: number): string {
  if (latest === null) return 'Fetching results…'
  if (latest.fetchedAt === null) {
    return latest.fetchFailed ? 'Results could not be fetched, and none are stored yet.' : 'There are no results yet.'
  }
  const ago = howLongAgo(now - latest.fetchedAt)
  return latest.fetchFailed
    ? `Results could not be fetched. These are the last stored, from ${ago}.`
    : `Results updated ${ago}.`
}

function howLongAgo(ms: number): string {
  const minutes = Math.floor(Math.max(0, ms) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
  const days = Math.floor(hours / 24)
  return `${days} ${days === 1 ? 'day' : 'days'} ago`
}

function TeamsOf(props: { player: RankedPlayer }) {
  const { teams } = props.player
  if (teams.length === 0) return <p className="pb-3 pl-11 text-sm text-slate-500">No teams.</p>

  return (
    <ul className="flex flex-col gap-1.5 pb-3 pl-11 text-sm">
      {teams.map((team) => (
        <li key={team.teams[0].id} className="flex items-baseline gap-2">
          <span className="w-5 shrink-0 text-right text-slate-400 tabular-nums">{team.seed}</span>
          <span className="min-w-0 flex-1 break-words">
            <TeamName team={team} />
          </span>
          <StatusMark status={team.status} />
          <span className={`w-8 shrink-0 text-right tabular-nums ${team.points === 0 ? 'text-slate-500' : ''}`}>
            {team.points}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** The name of a team, said the same way wherever its progress is drawn. */
export function TeamName(props: { team: TeamProgress }) {
  const { teams, lostPlayIn, status } = props.team
  return (
    <>
      <span className={status === 'eliminated' ? 'text-slate-500 line-through' : ''}>
        {/* A play-in slot is both of its teams until its play-in game is decided. */}
        {namesOf(teams)}
      </span>
      {lostPlayIn !== null && (
        <span className="text-slate-500">
          {' '}
          (<span className="line-through">{lostPlayIn.name}</span> lost the play-in)
        </span>
      )}
    </>
  )
}

const STATUS_MARKS: Record<TeamStatus, { label: string; look: string }> = {
  alive: { label: 'Alive', look: 'border-emerald-700 bg-emerald-950 text-emerald-300' },
  notYetPlayed: { label: 'Not yet played', look: 'border-slate-700 text-slate-300' },
  eliminated: { label: 'Out', look: 'border-transparent text-slate-500' },
}

function StatusMark(props: { status: TeamStatus }) {
  const { label, look } = STATUS_MARKS[props.status]
  return <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs whitespace-nowrap ${look}`}>{label}</span>
}
