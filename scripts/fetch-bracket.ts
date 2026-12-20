// Builds a tournament year's bracket from the public NCAA feed and writes it
// to src/bracket/years/<year>.json, which ships with the app. Run it once
// after Selection Sunday:
//
//   npm run bracket -- 2027
//
// The app picks the file up by itself, and new auctions are created for the
// newest year that has one. Running it again later is safe: a team's record
// is always the one it entered the tournament with.
//
// Three public endpoints, none needing a key:
//   - NCAA.com's own bracket query, for the field, seeds, regions, logos and records;
//   - the scoreboard for each opening game date, for each team's conference;
//   - the standings, for how each conference's name is written, and as a
//     second source of a team's conference.

import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bracketFromFeed, openingGames, type FeedChampionship } from './bracketFromFeed.ts'

const BRACKET_URL = 'https://sdataprod.ncaa.com/'
// Names a query stored on NCAA's server. If NCAA retires it, the bracket page
// on ncaa.com will be calling its replacement.
const BRACKET_QUERY = '0f017b52a0eb4f83e33ca93e1278190edcf2e4bfba8202d300350c7cf29db1f7'
const SCOREBOARD_URL = 'https://ncaa-api.henrygd.me/scoreboard/basketball-men/d1'
const STANDINGS_URL = 'https://ncaa-api.henrygd.me/standings/basketball-men/d1'

interface Scoreboard {
  games: { game: Record<'home' | 'away', ScoreboardTeam> }[]
}
interface ScoreboardTeam {
  names: { seo: string; short: string }
  conferences: { conferenceSeo: string }[]
}
interface Standings {
  data: { conference: string; standings: { School: string }[] }[]
}

const year = Number(process.argv[2])
if (!Number.isInteger(year) || year < 2000) {
  console.error('Usage: npm run bracket -- <tournament year>')
  process.exit(1)
}

async function fetchJson<Body>(url: string): Promise<Body> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${response.status} from ${url}`)
  return (await response.json()) as Body
}

const bracketQuery = new URLSearchParams({
  meta: 'GetBracketChampionship_ncaa',
  extensions: JSON.stringify({ persistedQuery: { version: 1, sha256Hash: BRACKET_QUERY } }),
  variables: JSON.stringify({ sportUrl: 'basketball-men', division: 1, year }),
})
const feed = await fetchJson<{ data: { championships: FeedChampionship[] } }>(`${BRACKET_URL}?${bracketQuery}`)
const championship = feed.data.championships[0]
if (championship?.year !== year) throw new Error(`The feed has no ${year} bracket yet.`)

// The scoreboard knows teams by the same slug as the bracket, but gives the
// conference as a slug too. The standings have the conference's name.
const standings = await fetchJson<Standings>(STANDINGS_URL)
const conferenceNames = new Map(standings.data.map(({ conference }) => [slug(conference), conference]))
const conferenceBySchool = new Map(
  standings.data.flatMap(({ conference, standings: teams }) => teams.map((team) => [team.School, conference] as const)),
)

const conferences = new Map<string, string>()
const dates = new Set(openingGames(championship).map((game) => game.startDate))
for (const date of dates) {
  const [month, day, fullYear] = date.split('/')
  const scoreboard = await fetchJson<Scoreboard>(`${SCOREBOARD_URL}/${fullYear}/${month}/${day}`)
  for (const { game } of scoreboard.games) {
    for (const team of [game.home, game.away]) {
      // The slug is not always clean ("uac-"), and the scoreboard's short
      // name is the one the standings use.
      const conference =
        conferenceNames.get(slug(team.conferences[0]?.conferenceSeo ?? '')) ?? conferenceBySchool.get(team.names.short)
      if (conference !== undefined) conferences.set(team.names.seo, conference)
    }
  }
  // The scoreboard host asks for no more than three requests a second.
  await new Promise((resolve) => setTimeout(resolve, 500))
}

const shortNames = new Map(
  championship.games.flatMap((game) => game.teams.map((team) => [team.seoname, team.nameShort] as const)),
)
const withoutConference: string[] = []
const bracket = bracketFromFeed(championship, (teamId) => {
  const conference = conferences.get(teamId) ?? conferenceBySchool.get(shortNames.get(teamId) ?? '')
  if (conference === undefined) withoutConference.push(teamId)
  return conference ?? ''
})
if (withoutConference.length > 0) {
  throw new Error(`Could not find a conference for: ${[...new Set(withoutConference)].join(', ')}`)
}

const file = join(dirname(dirname(fileURLToPath(import.meta.url))), 'src', 'bracket', 'years', `${year}.json`)
writeFileSync(file, JSON.stringify(bracket, null, 2) + '\n')
console.log(`Wrote ${bracket.lots.length} lots in ${bracket.regions.join(', ')} to ${file}`)

function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}
