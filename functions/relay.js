// Fetches the public NCAA bracket feed for a tournament year. No Firebase in
// here: index.js turns this into the Cloud Function.
//
// The feed is NCAA.com's own bracket query. Nobody documents it, so there are
// two ways in and the relay tries them in order:
//
//   1. a community proxy, which answers {"championships": [...]};
//   2. NCAA's server itself, which answers {"data": {"championships": [...]}}.
//
// Either can stop working without notice. If both do, change SOURCES. The app
// only ever sees the first shape.

// @ts-check

const PROXY_URL = 'https://ncaa-api.henrygd.me/brackets/basketball-men/d1'
const NCAA_URL = 'https://sdataprod.ncaa.com/'
// Names a query stored on NCAA's server. If NCAA retires it, the bracket page
// on ncaa.com will be calling its replacement.
const NCAA_QUERY = 'e651c2602fb9e82cdad6e947389600c6b69e0e463e437b78bf7ec614d6d15f80'

const TIMEOUT_MS = 8000

/** @type {{ name: string, url: (year: number) => string, bracketIn: (body: any) => unknown }[]} */
const SOURCES = [
  {
    name: 'proxy',
    url: (year) => `${PROXY_URL}/${year}`,
    bracketIn: (body) => body,
  },
  {
    name: 'ncaa',
    url: (year) =>
      `${NCAA_URL}?${new URLSearchParams({
        operationName: 'get_championship_ncaa',
        variables: JSON.stringify({ sportUrl: 'basketball-men', division: 1, year }),
        extensions: JSON.stringify({ persistedQuery: { version: 1, sha256Hash: NCAA_QUERY } }),
      })}`,
    bracketIn: (body) => body?.data,
  },
]

// Later rounds have empty team lists until the preceding games are played.
function hasTeams(bracket) {
  const games = /** @type {any} */ (bracket)?.championships?.[0]?.games
  return Array.isArray(games) && games.some((game) => Array.isArray(game?.teams) && game.teams.length > 0)
}

/**
 * The year as a number, from the last part of a request path such as
 * `/api/bracket-feed/2026`, or null if it is not a tournament year.
 *
 * @param {string} path
 * @returns {number | null}
 */
export function yearIn(path) {
  const last = path.split('/').filter(Boolean).at(-1) ?? ''
  return /^20\d\d$/.test(last) ? Number(last) : null
}

/**
 * What to answer a request for a year's bracket feed.
 *
 * 200 with the bracket, 404 if no source has a bracket for the year (which is
 * the case until Selection Sunday), or 502 if no source could be read.
 *
 * @param {number} year
 * @param {typeof fetch} [fetchFrom]
 * @returns {Promise<{ status: number, body: unknown }>}
 */
export async function relayBracketFeed(year, fetchFrom = fetch) {
  const failures = []
  let reached = false
  for (const source of SOURCES) {
    try {
      const response = await fetchFrom(source.url(year), { signal: AbortSignal.timeout(TIMEOUT_MS) })
      if (!response.ok) {
        // A year with no bracket yet is a 404 with a plain text body.
        if (response.status === 404) reached = true
        failures.push(`${source.name}: ${response.status}`)
        continue
      }
      const bracket = source.bracketIn(await response.json())
      if (hasTeams(bracket)) return { status: 200, body: bracket }
      reached = true
      failures.push(`${source.name}: no teams`)
    } catch (error) {
      failures.push(`${source.name}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  return reached
    ? { status: 404, body: { error: `The feed has no ${year} bracket.`, failures } }
    : { status: 502, body: { error: 'The feed could not be read.', failures } }
}
