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
//   kept         how many fetches have been stored
//   refreshing   when each forced fetch still on its way began, by its ID
//
// Nothing here ever writes `corrections`. A developer types them into the
// Firebase console (the README says how), and a fetch replaces the other
// fields and leaves that one alone. Results are worked out from `games`
// and `corrections` each time they are asked for, so a correction takes
// effect on the next ask and stays in effect whatever the feed says.
//
// Devices fetch at the same time, and a fetch can answer long after it began,
// so the last to answer is not the newest. Their clocks disagree and the feed
// can take a win back, so neither `fetchedAt` nor the number of games settles
// it. `kept` and `refreshing` do:
//
//   A forced fetch is overtaken by a forced fetch that began after it.
//   An ordinary fetch is overtaken by any fetch stored since it began.
//
// An overtaken fetch is dropped. A forced fetch writes down that it has begun
// without reading the document, because a whole auction may press Refresh at
// once and a transaction that read first would have them waiting on each other.

import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  runTransaction,
  serverTimestamp,
  type FieldValue,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore'
import { bracketFor } from '../bracket/bracket'
import { feedThroughRelay } from './relay'
import { readFeed, resultsFrom, type DecidedGames, type Results } from './results'

/** A stored copy younger than this is reused without calling the feed. */
export const REUSE_FOR_MS = 10 * 60 * 1000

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
   * True when this ask tried to fetch and could not, and no newer fetch has
   * been stored in the meantime. `results` are then the stored copy and
   * `ageMs` says how old it is.
   */
  fetchFailed: boolean
}

export interface ResultsStore {
  /**
   * The results for a tournament year. The stored copy is reused if it is
   * younger than ten minutes, and otherwise the feed is fetched and stored.
   * With `force` the feed itself is always fetched: neither the stored copy
   * nor any cache on the way to the feed answers in its place.
   *
   * If another fetch overtakes this one, what that fetch found is the answer.
   *
   * It does not reject when the feed or the database cannot be reached. It
   * rejects only for a year the app ships no bracket for.
   */
  resultsFor(year: number, options?: { force?: boolean }): Promise<YearResults>
}

interface Fetched {
  fetchedAt: number
  games: DecidedGames
  feedErrors: string[]
}

interface Stored extends Partial<Fetched> {
  corrections?: DecidedGames
  kept?: number
  /** By the database's clock, which every device shares. */
  refreshing?: Record<string, Timestamp>
}

/** The forced fetches on their way that began after the one given. */
function begunAfter(fetchId: string, refreshing: Record<string, Timestamp>): Record<string, Timestamp> {
  const began = refreshing[fetchId].valueOf()
  return Object.fromEntries(Object.entries(refreshing).filter(([, other]) => other.valueOf() > began))
}

export function storedResults(device: {
  firestore: Firestore
  /**
   * Fetches the feed's response for a year. `fresh` is true when the answer
   * must come from the feed itself and not from a cache. Tests set it.
   */
  fetchFeed?: (year: number, fresh: boolean) => Promise<unknown>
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

    const fetchId = doc(collection(firestore, 'results')).id
    const noteRefresh = (note: FieldValue) =>
      runTransaction(firestore, async (transaction) => {
        transaction.set(stored, { refreshing: { [fetchId]: note } }, { merge: true })
      })

    let copy: Stored
    try {
      const [snapshot] = await Promise.all([getDoc(stored), force ? noteRefresh(serverTimestamp()) : null])
      copy = snapshot.data() ?? {}
    } catch {
      // Without the stored copy there are no corrections to apply, so
      // fetching now could show results a developer has already overruled.
      return resultsIn({}, true)
    }

    const isFresh = copy.fetchedAt !== undefined && now() - copy.fetchedAt < REUSE_FOR_MS
    if (isFresh && !force) return resultsIn(copy, false)

    let fetched: Fetched | null = null
    try {
      const reading = readFeed(await fetchFeed(year, force), bracket)
      fetched = { fetchedAt: now(), games: reading.games, feedErrors: reading.errors }
    } catch {
      // The stored copy answers instead.
    }

    const overtaken = (latest: Stored) =>
      force ? !(fetchId in (latest.refreshing ?? {})) : (latest.kept ?? 0) !== (copy.kept ?? 0)

    if (fetched === null) {
      let latest: Stored
      try {
        latest = (await getDocFromServer(stored)).data() ?? {}
      } catch {
        return resultsIn(copy, true)
      }
      if (overtaken(latest)) return resultsIn(latest, false)
      if (force) {
        // Each device removes only its own marker. A read-modify-write would
        // make the whole table retry against each other during an outage.
        await noteRefresh(deleteField()).catch(() => {})
      }
      return resultsIn(latest, true)
    }

    try {
      return await runTransaction(firestore, async (transaction) => {
        const latest: Stored = (await transaction.get(stored)).data() ?? {}
        if (overtaken(latest)) return resultsIn(latest, false)
        const { kept = 0, refreshing = {} } = latest
        const next = {
          ...fetched,
          kept: kept + 1,
          refreshing: force ? begunAfter(fetchId, refreshing) : refreshing,
        }
        transaction.set(stored, next, { mergeFields: Object.keys(next) })
        return resultsIn({ ...latest, ...next }, false)
      })
    } catch {
      // What was fetched is still good for this device. The next ask fetches again.
      return resultsIn({ ...copy, ...fetched }, false)
    }
  }

  return { resultsFor }
}
