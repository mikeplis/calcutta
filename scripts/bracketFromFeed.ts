// Turns the NCAA bracket feed's response into a year's bracket. No network
// and no files: scripts/fetch-bracket.ts does the fetching and the writing.
//
// The feed has no list of teams. Teams exist only inside games, and a team
// whose opponent is not known yet sits alone in its game. So the field is
// read off the 32 round of 64 games, slot by slot, and a slot fed by a
// play-in game takes that game's two teams.

import type { Bracket, Lot, LotEntry, Team } from '../src/bracket/bracket.ts'

export interface FeedTeam {
  seoname: string
  nameShort: string
  seed: number
  logoUrl: string
  isTop: boolean
  wins: number
  losses: number
}

export interface FeedGame {
  bracketPositionId: number
  sectionId: number
  victorBracketPositionId: number | null
  victorGamePosition: string | null
  startDate: string
  teams: FeedTeam[]
}

export interface FeedChampionship {
  year: number
  games: FeedGame[]
  regions: { sectionId: number; title: string }[]
}

const LOGO_HOST = 'https://www.ncaa.com'

/** The seeds in each lot of a region, in selling order. */
const LOT_SEEDS = [[14, 15, 16], [12, 13], [11], [10], [9], [8], [7], [6], [5], [4], [3], [2], [1]]

// The feed counts the play-in games as its round 1 and the round of 64 as its
// round 2, and a game's round is the hundreds digit of its position.
const feedRound = (game: FeedGame) => Math.floor(game.bracketPositionId / 100)

/** The play-in games and the round of 64 games: every game a team can start the tournament in. */
export function openingGames(championship: FeedChampionship): FeedGame[] {
  return championship.games.filter((game) => feedRound(game) <= 2)
}

/**
 * The bracket in `championship`. `conferenceOf` gives a team's conference
 * from its feed slug, because the bracket feed does not carry it.
 *
 * Throws if the field is not complete, which is what the feed looks like
 * before Selection Sunday.
 */
export function bracketFromFeed(championship: FeedChampionship, conferenceOf: (teamId: string) => string): Bracket {
  const games = [...championship.games].sort((a, b) => a.bracketPositionId - b.bracketPositionId)

  // A team's record on a game is its record going into that game, so its
  // earliest game holds the record it entered the tournament with.
  const recordOf = new Map<string, string>()
  for (const game of games) {
    for (const team of game.teams) {
      if (!recordOf.has(team.seoname)) recordOf.set(team.seoname, `${team.wins}-${team.losses}`)
    }
  }

  const playInInto = new Map<string, FeedGame>()
  for (const game of games.filter((game) => feedRound(game) === 1)) {
    const place = `${game.victorBracketPositionId} ${game.victorGamePosition}`
    const other = playInInto.get(place)
    if (other !== undefined) {
      throw new Error(
        `Play-in games ${other.bracketPositionId} and ${game.bracketPositionId} both lead to game ${place}.`,
      )
    }
    playInInto.set(place, game)
  }

  if (championship.year === 2027 && playInInto.size !== 12) {
    throw new Error(`Expected 12 play-in games for 2027, found ${playInInto.size}.`)
  }

  // Sections 2 to 5 are the four regions. Which name sits on which section
  // changes every year, and the titles come with stray spaces and odd case.
  const regions = championship.regions
    .filter((region) => region.title.trim() !== '')
    .sort((a, b) => a.sectionId - b.sectionId)
    .map((region) => ({ sectionId: region.sectionId, name: capitalised(region.title.trim()) }))
  if (regions.length !== 4) throw new Error(`Expected 4 regions in the feed, found ${regions.length}.`)

  const lots: Lot[] = []
  for (const region of regions) {
    const entryAtSeed = new Map<number, LotEntry>()
    const team = (from: FeedTeam): Team => ({
      id: from.seoname,
      name: from.nameShort,
      seed: from.seed,
      region: region.name,
      logoUrl: LOGO_HOST + from.logoUrl,
      record: recordOf.get(from.seoname) ?? '',
      conference: conferenceOf(from.seoname),
    })

    for (const game of games.filter((game) => feedRound(game) === 2 && game.sectionId === region.sectionId)) {
      for (const position of ['Top', 'Bottom']) {
        const where = `${region.name} game ${game.bracketPositionId} ${position}`
        const playIn = playInInto.get(`${game.bracketPositionId} ${position}`)
        let entry: LotEntry
        if (playIn !== undefined) {
          const [first, second] = playIn.teams
          if (playIn.teams.length !== 2 || first.seed !== second.seed) {
            throw new Error(`Play-in game ${playIn.bracketPositionId} does not hold two teams of one seed yet.`)
          }
          entry = { kind: 'playIn', seed: first.seed, teams: [team(first), team(second)] }
        } else {
          const only = game.teams.find((candidate) => candidate.isTop === (position === 'Top'))
          if (only === undefined) throw new Error(`No team at ${where} yet.`)
          entry = { kind: 'team', team: team(only) }
        }
        const seed = entry.kind === 'team' ? entry.team.seed : entry.seed
        if (entryAtSeed.has(seed)) throw new Error(`${region.name} has two ${seed} seeds.`)
        entryAtSeed.set(seed, entry)
      }
    }

    for (const seeds of LOT_SEEDS) {
      lots.push({
        id: `${region.name.toLowerCase()}-${seeds.join('-')}`,
        region: region.name,
        seeds,
        entries: seeds.map((seed) => {
          const entry = entryAtSeed.get(seed)
          if (entry === undefined) throw new Error(`${region.name} has no ${seed} seed yet.`)
          return entry
        }),
      })
    }
  }

  const teamIds = lots.flatMap((lot) =>
    lot.entries.flatMap((entry) => (entry.kind === 'team' ? [entry.team.id] : entry.teams.map((each) => each.id))),
  )
  const expected = 64 + playInInto.size
  if (new Set(teamIds).size !== teamIds.length || teamIds.length !== expected) {
    throw new Error(`Expected ${expected} different teams, found ${new Set(teamIds).size} in ${teamIds.length} places.`)
  }

  return { year: championship.year, regions: regions.map((region) => region.name), lots }
}

function capitalised(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
}
