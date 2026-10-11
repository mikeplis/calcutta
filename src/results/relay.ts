// How the app reaches the bracket feed: through the relay, on its own origin.
// Hosting sends the path to the `bracketFeed` Cloud Function (functions/), and
// `npm run dev` sends it straight to the feed (vite.config.ts). No Firebase.

const RELAY_PATH = '/api/bracket-feed'

/**
 * Where to ask the relay for a year's feed.
 *
 * Hosting's CDN may answer the plain path from its cache for a short while.
 * Give `freshAt`, the time now, and the path is one no cache has seen, so the
 * request reaches the function and the function reaches the feed. The
 * function tells the CDN not to keep the answer to such a request.
 */
export function relayPath(year: number, options: { freshAt?: number } = {}): string {
  const path = `${RELAY_PATH}/${year}`
  return options.freshAt === undefined ? path : `${path}?fresh=${options.freshAt}`
}

/**
 * The feed's response for a year, through the relay. With `fresh`, no cache
 * between the app and the feed answers in its place. Rejects if the relay has
 * no bracket to give.
 */
export async function feedThroughRelay(year: number, fresh: boolean): Promise<unknown> {
  const response = fresh
    ? await fetch(relayPath(year, { freshAt: Date.now() }), { cache: 'no-store' })
    : await fetch(relayPath(year))
  if (!response.ok) throw new Error(`The relay answered ${response.status} for ${year}.`)
  return response.json()
}
