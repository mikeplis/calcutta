// A tournament year's bracket: its teams and the lots they are sold in.
//
// Each year's bracket is a JSON file in ./years, written by
// `npm run bracket -- <year>` (scripts/fetch-bracket.ts) and shipped with the
// app. Nothing here is fetched while the app runs.

// The bracket script reads this file's types outside Vite, so the glob below
// brings its own typing.
/// <reference types="vite/client" />

export interface Team {
  /** Fixed for good. It is the NCAA feed's own slug for the team, so results from the feed match on it. */
  id: string
  name: string
  seed: number
  region: string
  logoUrl: string
  /** Wins and losses going into the tournament, for example "32-2". */
  record: string
  conference: string
}

/**
 * One place in the bracket. A play-in slot holds both teams that contest it;
 * its owner ends up with whichever of them wins the play-in game.
 */
export type LotEntry = { kind: 'team'; team: Team } | { kind: 'playIn'; seed: number; teams: [Team, Team] }

export interface Lot {
  /** Fixed for good, for example "east-14-15-16" or "west-11". */
  id: string
  region: string
  /** The seeds sold in this lot, lowest number first. More than one makes it a bundle. */
  seeds: number[]
  /** One entry per seed, in the same order as `seeds`. */
  entries: LotEntry[]
}

export interface Bracket {
  year: number
  /** In selling order. */
  regions: string[]
  /** In selling order. */
  lots: Lot[]
}

const brackets = new Map<number, Bracket>()
for (const bracket of Object.values(
  import.meta.glob<Bracket>('./years/*.json', { eager: true, import: 'default' }),
)) {
  brackets.set(bracket.year, bracket)
}

/** The bracket for a tournament year, if the app ships one. */
export function bracketFor(year: number): Bracket | undefined {
  return brackets.get(year)
}

/** The newest tournament year the app ships a bracket for. New auctions are created for it. */
export function latestBracketYear(): number {
  return Math.max(...brackets.keys())
}

/** Every team in an entry: one, or the two in a play-in slot. */
export function teamsInEntry(entry: LotEntry): Team[] {
  return entry.kind === 'team' ? [entry.team] : entry.teams
}

/** Every team in a lot, both teams of a play-in slot included. */
export function teamsInLot(lot: Lot): Team[] {
  return lot.entries.flatMap(teamsInEntry)
}

/** Every team in the field: 68 when there are four play-in games. */
export function teamsIn(bracket: Bracket): Team[] {
  return bracket.lots.flatMap(teamsInLot)
}

/** What to call a lot on screen, for example "East 14/15/16" or "West 11". */
export function lotName(lot: Lot): string {
  return `${lot.region} ${lot.seeds.join('/')}`
}

/** The lot with this ID in a tournament year's bracket, if the app ships that bracket and the lot is in it. */
export function lotIn(year: number, lotId: string): Lot | undefined {
  return bracketFor(year)?.lots.find((lot) => lot.id === lotId)
}

/** What to call the lot with this ID on screen. A lot that is in no bracket goes by its ID. */
export function lotNameIn(year: number, lotId: string): string {
  const lot = lotIn(year, lotId)
  return lot !== undefined ? lotName(lot) : lotId
}

/**
 * One place in the bracket in words: the team's name, or "Howard or Wagner"
 * for the two teams of a play-in slot whose play-in game is undecided.
 */
export function namesOf(teams: readonly Team[]): string {
  return teams.map((team) => team.name).join(' or ')
}
