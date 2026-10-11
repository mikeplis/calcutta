// A tournament year's results, fetched from the feed when the stored copy is
// old and reused when it is not.
//
// Results are stored once per year, in the document `results/<year>`, and
// every auction of that year shares them. The document holds:
//
//   fetchedAt    when the feed was last read, in milliseconds since the epoch
//   games        the games the feed had a winner for at that moment
//   feedErrors   what in the feed could not be used
//   corrections  games decided by hand, in the same shape as `games`
//
// Nothing here ever writes `corrections`. A developer types them into the
// Firebase console (the README says how), and a fetch replaces the other
// three fields and leaves that one alone. Results are worked out from `games`
// and `corrections` each time they are asked for, so a correction takes
// effect on the next ask and stays in effect whatever the feed says.

import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore'
import { bracketFor } from '../bracket/bracket'
import { readFeed, resultsFrom, type DecidedGames, type Results } from './results'

/** A stored copy younger than this is reused without calling the feed. */
export const REUSE_FOR_MS = 10 * 60 * 1000

/** Where the relay answers. Scripts and tests never use it; the app does. */
const RELAY_PATH = '/api/bracket-feed'

export interface YearResults {
  /**
   * Always there. If the feed has never been read for the year, every team
   * is in it as not played, plus whatever corrections say.
   */
  results: Results
  /** When the feed was last read, in milliseconds since the epoch, or null if it never has been. */
  fetchedAt: number | null
  /** How long ago that was, in milliseconds, or null if it never has been. */
  ageMs: number | null
  /**
   * True when this ask tried to fetch and could not. `results` are then the
   * stored copy and `ageMs` says how old it is.
   */
  fetchFailed: boolean
}

export interface ResultsStore {
  /**
   * The results for a tournament year. The stored copy is reused if it is
   * younger than ten minutes, and otherwise the feed is fetched and stored.
   * With `force` the feed is always fetched.
   *
   * It does not reject when the feed or the database cannot be reached. It
   * rejects only for a year the app ships no bracket for.
   */
  resultsFor(year: number, options?: { force?: boolean }): Promise<YearResults>
}

interface Stored {
  fetchedAt?: number
  games?: DecidedGames
  feedErrors?: string[]
  corrections?: DecidedGames
}

/** The feed's response for a year, through the relay. Rejects if the relay has no bracket to give. */
export async function feedThroughRelay(year: number): Promise<unknown> {
  const response = await fetch(`${RELAY_PATH}/${year}`)
  if (!response.ok) throw new Error(`The relay answered ${response.status} for ${year}.`)
  return response.json()
}

export function storedResults(device: {
  firestore: Firestore
  /** Fetches the feed's response for a year. Tests set it. */
  fetchFeed?: (year: number) => Promise<unknown>
  /** The time now, in milliseconds since the epoch. Tests set it. */
  now?: () => number
}): ResultsStore {
  const { firestore, fetchFeed = feedThroughRelay, now = Date.now } = device

  async function resultsFor(year: number, { force = false } = {}): Promise<YearResults> {
    const bracket = bracketFor(year)
    if (bracket === undefined) throw new Error(`The app has no bracket for ${year}.`)
    const stored = doc(firestore, 'results', String(year))

    /** The year's results as a stored copy has them. */
    const resultsIn = (copy: Stored, fetchFailed: boolean): YearResults => {
      const reading = { games: copy.games ?? {}, errors: copy.feedErrors ?? [] }
      const fetchedAt = copy.fetchedAt ?? null
      return {
        results: resultsFrom(bracket, reading, copy.corrections ?? {}),
        fetchedAt,
        ageMs: fetchedAt === null ? null : Math.max(0, now() - fetchedAt),
        fetchFailed,
      }
    }

    let copy: Stored
    try {
      copy = ((await getDoc(stored)).data() as Stored | undefined) ?? {}
    } catch {
      // Without the stored copy there are no corrections to apply, so
      // fetching now could show results a developer has already overruled.
      return resultsIn({}, true)
    }

    const isFresh = copy.fetchedAt !== undefined && now() - copy.fetchedAt < REUSE_FOR_MS
    if (isFresh && !force) return resultsIn(copy, false)

    let fetched: Required<Omit<Stored, 'corrections'>>
    try {
      const reading = readFeed(await fetchFeed(year), bracket)
      fetched = { fetchedAt: now(), games: reading.games, feedErrors: reading.errors }
    } catch {
      return resultsIn(copy, true)
    }

    try {
      await setDoc(stored, fetched, { mergeFields: ['fetchedAt', 'games', 'feedErrors'] })
    } catch {
      // The results are still good for this device. The next ask fetches again.
    }
    return resultsIn({ ...fetched, corrections: copy.corrections }, false)
  }

  return { resultsFor }
}
