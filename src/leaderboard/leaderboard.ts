// The leaderboard: who is winning as the tournament is played, and who wins
// the two prizes. It is worked out from who owns which lots and the year's
// results. No Firebase, no network, no browser and no clock.

import type { Bracket, LotEntry, Team } from '../bracket/bracket'
import { teamIn, type Results } from '../results/results'
import type { Auction } from '../rules/auction'

/**
 * Where a team stands in the tournament.
 *
 * - `alive`: it has won at least one round and has not lost.
 * - `notYetPlayed`: it has neither won a round nor lost. A team that has won
 *   only its play-in game is here, and so is a play-in slot whose play-in
 *   game is undecided.
 * - `eliminated`: it has lost. It keeps the points it earned before that.
 */
export type TeamStatus = 'alive' | 'notYetPlayed' | 'eliminated'

export interface Owner {
  id: string
  name: string
}

/** One place in the bracket and how it is doing: a team, or a play-in slot. */
export interface TeamStanding {
  /** The lot it was sold in. */
  lotId: string
  seed: number
  /**
   * The team. For a play-in slot this is the winner of its play-in game
   * alone, or both of its teams while that game is undecided.
   */
  teams: Team[]
  /** For a play-in slot whose play-in game is decided, the team that lost it. Otherwise null. */
  lostPlayIn: Team | null
  /** The rounds it has won, lowest first: 1 for the round of 64 up to 6 for the championship game. */
  roundsWon: number[]
  /** The seed times the round number, for each round won. A play-in game earns nothing. */
  points: number
  status: TeamStatus
}

/** One player's line of the leaderboard. */
export interface PlayerStanding extends Owner {
  /** 1 for the most points. Players with equal points share a rank, and the ranks after them are skipped: 1, 2, 2, 4. */
  rank: number
  /** True when another player has the same points and so the same rank. */
  tied: boolean
  /** The points of every team they own. Unspent balance earns nothing. */
  points: number
  /** Every team of every lot they own, in the order they won the lots. */
  teams: TeamStanding[]
}

/** A team that can still win the tournament, and who owns it. */
export interface AliveTeam extends TeamStanding {
  /** Null if the lot never sold. */
  owner: Owner | null
}

export interface Leaderboard {
  /** Every player, the most points first. Players with equal points stay in rotation order. */
  players: PlayerStanding[]
  /**
   * Every team that has not been eliminated, whether or not it has played,
   * the lowest seed number first. Teams nobody owns are among them.
   */
  stillAlive: AliveTeam[]
  /**
   * The team that won the tournament and the player who owns it, who is the
   * champion owner. `owner` is null if that team's lot never sold. The whole
   * thing is null until the championship game is decided.
   */
  champion: { team: Team; owner: Owner | null } | null
}

/** The last round, the championship game. Winning it wins the tournament. */
const CHAMPIONSHIP_ROUND = 6

function standingOf(lotId: string, entry: LotEntry, results: Results): TeamStanding {
  const seed = entry.kind === 'team' ? entry.team.seed : entry.seed
  const team = teamIn(entry, results)
  if (team === null) {
    // A play-in slot before its play-in game.
    const teams = entry.kind === 'playIn' ? [...entry.teams] : []
    return { lotId, seed, teams, lostPlayIn: null, roundsWon: [], points: 0, status: 'notYetPlayed' }
  }

  const result = results.teams[team.id]
  const roundsWon = result?.roundsWon ?? []
  const status: TeamStatus = result?.eliminated ? 'eliminated' : roundsWon.length > 0 ? 'alive' : 'notYetPlayed'
  return {
    lotId,
    seed,
    teams: [team],
    lostPlayIn: entry.kind === 'playIn' ? (entry.teams.find((each) => each.id !== team.id) ?? null) : null,
    roundsWon: [...roundsWon],
    points: roundsWon.reduce((total, round) => total + seed * round, 0),
    status,
  }
}

/**
 * The leaderboard of `auction` in the tournament of `bracket`, as `results`
 * stand. `bracket` and `results` must both be for the auction's own
 * tournament year.
 */
export function leaderboardFor(auction: Pick<Auction, 'players'>, bracket: Bracket, results: Results): Leaderboard {
  const ownerOf = new Map<string, Owner>()
  for (const player of auction.players) {
    for (const sold of player.lots) ownerOf.set(sold.lotId, { id: player.id, name: player.name })
  }

  const standings = bracket.lots.flatMap((lot) => lot.entries.map((entry) => standingOf(lot.id, entry, results)))

  const unranked = auction.players.map((player) => {
    const teams = player.lots.flatMap((sold) => standings.filter((standing) => standing.lotId === sold.lotId))
    return {
      id: player.id,
      name: player.name,
      points: teams.reduce((total, team) => total + team.points, 0),
      teams,
    }
  })
  const players = unranked
    .map((player) => ({
      ...player,
      rank: 1 + unranked.filter((other) => other.points > player.points).length,
      tied: unranked.some((other) => other !== player && other.points === player.points),
    }))
    // Sorting is stable, so players level on points stay in rotation order.
    .sort((a, b) => a.rank - b.rank)

  const withOwner = standings.map((standing) => ({ ...standing, owner: ownerOf.get(standing.lotId) ?? null }))
  const winner = withOwner.find((standing) => standing.roundsWon.includes(CHAMPIONSHIP_ROUND))

  return {
    players,
    stillAlive: withOwner
      .filter((standing) => standing.status !== 'eliminated')
      // Stable again: teams of the same seed stay in the bracket's order.
      .sort((a, b) => a.seed - b.seed),
    champion: winner === undefined ? null : { team: winner.teams[0], owner: winner.owner },
  }
}
