import { readFileSync } from 'node:fs'
import type { FeedChampionship, FeedGame, FeedTeam } from '../../scripts/bracketFromFeed.ts'
import type { Bracket } from '../bracket/bracket.ts'
import { savedFeed } from '../results/fixtures/feeds.ts'

interface PlayedTeam extends FeedTeam {
  isWinner: boolean
}

interface PlayedGame extends FeedGame {
  teams: PlayedTeam[]
}

interface PlayedChampionship extends FeedChampionship {
  games: PlayedGame[]
}

export interface ExpandedFeed {
  championships: [PlayedChampionship]
}

const ASSUMED_2027_PLAY_INS = [
  { number: 105, into: 201 },
  { number: 106, into: 217 },
  { number: 107, into: 208 },
  { number: 108, into: 216 },
  { number: 109, into: 203 },
  { number: 110, into: 219 },
  { number: 111, into: 211 },
  { number: 112, into: 227 },
]

export function expandedFeed(moment: 'complete' | 'before-any-game' = 'complete'): ExpandedFeed {
  const feed = savedFeed(moment) as ExpandedFeed
  const [championship] = feed.championships
  championship.year = 2027
  for (const { number, into } of ASSUMED_2027_PLAY_INS) addPlayIn(championship.games, number, into, moment === 'complete')
  addRecords(championship.games)
  return feed
}

function addPlayIn(games: PlayedGame[], number: number, into: number, played: boolean): void {
  const next = games.find((game) => game.bracketPositionId === into)
  const team = next?.teams.find((each) => !each.isTop)
  if (next === undefined || team === undefined) throw new Error(`Game ${into} has no bottom team.`)
  // The feed leaves a team out of a game it has not reached yet.
  if (!played) next.teams = next.teams.filter((each) => each !== team)
  games.push({
    bracketPositionId: number,
    sectionId: 1,
    victorBracketPositionId: into,
    victorGamePosition: 'Bottom',
    startDate: '03/18/2026',
    teams: [
      {
        seoname: `test-team-${number}`,
        nameShort: `Test Team ${number}`,
        seed: team.seed,
        logoUrl: `/sites/default/files/images/logos/schools/t/test-team-${number}.70.png`,
        isTop: true,
        isWinner: false,
        wins: 20,
        losses: 14,
      },
      { ...team, isTop: false, isWinner: played },
    ],
  })
}

/**
 * The saved feed came through the relay, which leaves out the records that
 * the importer reads. This puts them back the way NCAA.com gives them: each
 * team's record going into each game.
 */
function addRecords(games: PlayedGame[]): void {
  const bracket2026 = JSON.parse(
    readFileSync(new URL('../bracket/years/2026.json', import.meta.url), 'utf8'),
  ) as Bracket
  const records = new Map(
    bracket2026.lots
      .flatMap((lot) => lot.entries)
      .flatMap((entry) => (entry.kind === 'team' ? [entry.team] : entry.teams))
      .map((team) => {
        const [wins, losses] = team.record.split('-').map(Number)
        return [team.id, { wins, losses }]
      }),
  )
  for (const game of [...games].sort((a, b) => a.bracketPositionId - b.bracketPositionId)) {
    for (const team of game.teams) {
      const record = records.get(team.seoname)
      if (record === undefined) continue
      Object.assign(team, record)
      if (team.isWinner) record.wins += 1
    }
  }
}
