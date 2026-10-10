// A tournament year's results, and the reader that works them out from the
// NCAA bracket feed. No Firebase, no network and no clock: storedResults.ts
// does the fetching and the storing.
//
// Results are keyed by the bracket's team IDs, which are the feed's own slugs
// for the teams, so no name is ever compared.

import { teamsIn, type Bracket, type LotEntry, type Team } from '../bracket/bracket'

export interface TeamResult {
  /**
   * The rounds this team has won, lowest first: 1 for the round of 64 up to 6
   * for the championship game. A win in a play-in game is not among them.
   */
  roundsWon: number[]
  /** True once the team has lost a game, a play-in game included. A team that has not played is not eliminated. */
  eliminated: boolean
  /** True for the loser of a play-in game, which never reached round 1. */
  lostPlayIn: boolean
}

export interface Results {
  /** One for every team in the year's bracket, by team ID. */
  teams: Record<string, TeamResult>
  /**
   * What could not be used, in words fit for a developer: a team in the feed
   * that is not in the bracket, a game the feed contradicts itself on, a
   * correction that names an unknown team or game. Empty when all is well.
   */
  errors: string[]
}

/** A game that has a winner. Both are team IDs. */
export interface DecidedGame {
  winner: string
  loser: string
}

/**
 * Decided games by the feed's number for the game, which is also the number
 * a correction is stored under. 101 to 104 are the play-in games, 201 to 232
 * the round of 64, 301 to 316 round 2, 401 to 408 round 3, 501 to 504 round
 * 4, 601 and 602 round 5, and 701 is the championship game.
 */
export type DecidedGames = Record<string, DecidedGame>

/** What the feed said: the games it has a winner for, and what in it could not be used. */
export interface FeedReading {
  games: DecidedGames
  errors: string[]
}

interface FeedTeam {
  seoname: string
  isWinner: boolean
}

interface FeedGame {
  bracketPositionId: number
  teams: FeedTeam[]
}

/** Thrown when a response is not a bracket at all, for example an error page. */
export class UnreadableFeed extends Error {}

function gamesIn(feed: unknown): FeedGame[] {
  const games = (feed as { championships?: { games?: unknown }[] } | null)?.championships?.[0]?.games
  if (!Array.isArray(games) || games.length === 0) {
    throw new UnreadableFeed('The feed response holds no bracket games.')
  }
  for (const game of games as Partial<FeedGame>[]) {
    if (typeof game?.bracketPositionId !== 'number' || !Array.isArray(game.teams)) {
      throw new UnreadableFeed('The feed response holds a game with no number or no list of teams.')
    }
  }
  return games as FeedGame[]
}

/**
 * The games the feed has a winner for.
 *
 * A game is decided by its winner flag and nothing else. A forfeit is final
 * with no scores, and a game in progress has scores and no winner.
 *
 * Throws `UnreadableFeed` if `feed` is not a bracket.
 */
export function readFeed(feed: unknown, bracket: Bracket): FeedReading {
  const inBracket = new Set(teamsIn(bracket).map((team) => team.id))
  const games: DecidedGames = {}
  const errors: string[] = []
  const unknown = new Set<string>()

  for (const game of [...gamesIn(feed)].sort((a, b) => a.bracketPositionId - b.bracketPositionId)) {
    for (const team of game.teams) {
      if (!inBracket.has(team.seoname)) unknown.add(team.seoname)
    }
    const winners = game.teams.filter((team) => team.isWinner)
    if (winners.length === 0) continue
    const losers = game.teams.filter((team) => !team.isWinner)
    if (winners.length !== 1 || losers.length !== 1) {
      errors.push(`Game ${game.bracketPositionId} in the feed has a winner but not exactly one winner and one loser.`)
      continue
    }
    games[String(game.bracketPositionId)] = { winner: winners[0].seoname, loser: losers[0].seoname }
  }

  for (const id of unknown) {
    errors.push(`The feed has a team "${id}" that is not in the ${bracket.year} bracket.`)
  }
  return { games, errors }
}

/** The round a game belongs to: 0 for a play-in game, 1 to 6 for a round, or undefined if there is no such game. */
function roundOf(gameNumber: string): number | undefined {
  if (!/^[1-7]\d\d$/.test(gameNumber)) return undefined
  // The feed counts the play-in games as its round 1 and the round of 64 as
  // its round 2, and a game's round is the hundreds digit of its number.
  return Math.floor(Number(gameNumber) / 100) - 1
}

/**
 * The year's results from its decided games. A game in `corrections` is used
 * in place of what `games` says about that game.
 */
export function resultsFrom(bracket: Bracket, games: DecidedGames, corrections: DecidedGames = {}): Results {
  const teams: Record<string, TeamResult> = {}
  for (const team of teamsIn(bracket)) {
    teams[team.id] = { roundsWon: [], eliminated: false, lostPlayIn: false }
  }
  const errors: string[] = []

  // Corrections are typed by hand into the database, so each is checked, and
  // one that is wrong is left out whole and reported.
  const usable: DecidedGames = {}
  for (const [gameNumber, game] of Object.entries(corrections) as [string, Partial<DecidedGame> | null][]) {
    if (roundOf(gameNumber) === undefined) {
      errors.push(`There is a correction for game "${gameNumber}", which is not a game number.`)
      continue
    }
    if (typeof game?.winner !== 'string' || typeof game.loser !== 'string') {
      errors.push(`The correction for game ${gameNumber} is not a winner and a loser.`)
      continue
    }
    const unknown = [game.winner, game.loser].filter((id) => teams[id] === undefined)
    for (const id of unknown) {
      errors.push(`The correction for game ${gameNumber} names a team "${id}" that is not in the ${bracket.year} bracket.`)
    }
    if (unknown.length === 0) usable[gameNumber] = { winner: game.winner, loser: game.loser }
  }

  for (const [gameNumber, game] of Object.entries({ ...games, ...usable })) {
    const round = roundOf(gameNumber)
    if (round === undefined) continue
    const winner = teams[game.winner]
    const loser = teams[game.loser]
    if (winner !== undefined && round > 0) winner.roundsWon.push(round)
    if (loser !== undefined) {
      loser.eliminated = true
      if (round === 0) loser.lostPlayIn = true
    }
  }
  for (const team of Object.values(teams)) team.roundsWon.sort((a, b) => a - b)

  return { teams, errors }
}

/** The reader: the year's results from the feed's response. Throws `UnreadableFeed` if it is not a bracket. */
export function resultsFromFeed(feed: unknown, bracket: Bracket, corrections: DecidedGames = {}): Results {
  const reading = readFeed(feed, bracket)
  const results = resultsFrom(bracket, reading.games, corrections)
  return { teams: results.teams, errors: [...reading.errors, ...results.errors] }
}

/**
 * The team an entry in a lot has come down to. For a play-in slot that is the
 * winner of its play-in game, or null while the game is undecided. Score the
 * slot as that team once there is one.
 */
export function teamIn(entry: LotEntry, results: Results): Team | null {
  if (entry.kind === 'team') return entry.team
  const [first, second] = entry.teams
  if (results.teams[second.id]?.lostPlayIn) return first
  if (results.teams[first.id]?.lostPlayIn) return second
  return null
}
