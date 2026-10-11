import { deleteDoc, doc, setDoc, type Firestore } from 'firebase/firestore'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { shutDownDevices, startDevice } from '../testing/devices'
import { savedFeed, type SavedFeed } from './fixtures/feeds'
import type { DecidedGames } from './results'
import { storedResults } from './storedResults'

const MINUTE = 60_000
const NOON = Date.UTC(2026, 2, 19, 12)

/** A device with its own clock and its own line to the feed, both in the test's hands. */
function device(feedNow: SavedFeed | 'down' | 'not a bracket' = 'complete') {
  const { firestore } = startDevice()
  const state = { feed: feedNow, time: NOON, fetches: 0, askedForFresh: [] as boolean[] }
  const store = storedResults({
    firestore,
    now: () => state.time,
    fetchFeed: async (year, fresh) => {
      state.fetches += 1
      state.askedForFresh.push(fresh)
      if (year !== 2026) throw new Error(`Asked the feed for ${year}.`)
      if (state.feed === 'down') throw new Error('The feed is down.')
      if (state.feed === 'not a bracket') return 'Resource not found'
      return savedFeed(state.feed)
    },
  })
  return { firestore, state, store }
}

/** What the README tells a developer to do in the Firebase console. */
async function correctByHand(firestore: Firestore, corrections: DecidedGames) {
  await setDoc(doc(firestore, 'results', '2026'), { corrections }, { merge: true })
}

beforeEach(async () => {
  // Results are stored once per year, so every test here shares one document.
  const { firestore } = startDevice()
  await deleteDoc(doc(firestore, 'results', '2026'))
})
afterEach(shutDownDevices)

describe('the first time anyone asks for a year', () => {
  it('fetches the feed and gives the results it holds, fetched just now', async () => {
    const first = device('complete')

    const loaded = await first.store.resultsFor(2026)

    expect(first.state.fetches).toBe(1)
    expect(loaded.results.teams['michigan'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
    expect(loaded.results.teams['uconn']).toEqual({ roundsWon: [1, 2, 3, 4, 5], eliminated: true, lostPlayIn: false })
    expect(loaded.results.errors).toEqual([])
    expect(loaded).toMatchObject({ fetchedAt: NOON, ageMs: 0, fetchFailed: false })
  })
})

describe('a stored copy younger than ten minutes', () => {
  it('is reused by another device without calling the feed, and comes with its age', async () => {
    await device('mid-round1-live').store.resultsFor(2026)
    // If this device did call the feed, it would see the tournament finished.
    const second = device('complete')
    second.state.time = NOON + 9 * MINUTE

    const loaded = await second.store.resultsFor(2026)

    expect(second.state.fetches).toBe(0)
    expect(loaded.results.teams['tcu']).toEqual({ roundsWon: [1], eliminated: false, lostPlayIn: false })
    expect(loaded.results.teams['michigan'].roundsWon).toEqual([])
    expect(loaded).toMatchObject({ fetchedAt: NOON, ageMs: 9 * MINUTE, fetchFailed: false })
  })

  it('is reused by the device that fetched it', async () => {
    const only = device('complete')
    await only.store.resultsFor(2026)
    only.state.time = NOON + 5 * MINUTE

    const loaded = await only.store.resultsFor(2026)

    expect(only.state.fetches).toBe(1)
    expect(loaded.results.teams['michigan'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
    expect(loaded.ageMs).toBe(5 * MINUTE)
  })
})

describe('a stored copy ten minutes old', () => {
  it('is replaced by a fetch, for every device', async () => {
    await device('mid-round1-live').store.resultsFor(2026)
    const second = device('complete')
    second.state.time = NOON + 10 * MINUTE

    const loaded = await second.store.resultsFor(2026)

    expect(second.state.fetches).toBe(1)
    expect(loaded.results.teams['michigan'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
    expect(loaded).toMatchObject({ fetchedAt: NOON + 10 * MINUTE, ageMs: 0, fetchFailed: false })

    const third = device('down')
    third.state.time = NOON + 11 * MINUTE
    const reused = await third.store.resultsFor(2026)
    expect(third.state.fetches).toBe(0)
    expect(reused.results.teams['michigan'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
    expect(reused.ageMs).toBe(1 * MINUTE)
  })

  it('does not keep a game the feed no longer has a winner for', async () => {
    await device('complete').store.resultsFor(2026)
    const second = device('before-any-game')
    second.state.time = NOON + 10 * MINUTE

    const loaded = await second.store.resultsFor(2026)

    expect(loaded.results.teams['michigan']).toEqual({ roundsWon: [], eliminated: false, lostPlayIn: false })
    expect(loaded.results.teams['uconn']).toEqual({ roundsWon: [], eliminated: false, lostPlayIn: false })
  })
})

describe('a forced fetch', () => {
  it('calls the feed even when the stored copy was fetched a moment ago', async () => {
    await device('mid-round1-live').store.resultsFor(2026)
    const second = device('complete')
    second.state.time = NOON + 1 * MINUTE

    const loaded = await second.store.resultsFor(2026, { force: true })

    expect(second.state.fetches).toBe(1)
    expect(loaded.results.teams['michigan'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
    expect(loaded).toMatchObject({ fetchedAt: NOON + 1 * MINUTE, ageMs: 0, fetchFailed: false })
  })

  it('asks for an answer that no cache in between has kept, which an ordinary fetch does not', async () => {
    const only = device('complete')

    await only.store.resultsFor(2026)
    await only.store.resultsFor(2026, { force: true })

    expect(only.state.askedForFresh).toEqual([false, true])
  })

  it('calls the feed every time', async () => {
    const only = device('complete')

    await only.store.resultsFor(2026, { force: true })
    await only.store.resultsFor(2026, { force: true })
    await only.store.resultsFor(2026, { force: true })

    expect(only.state.fetches).toBe(3)
  })
})

describe('a fetch that fails', () => {
  it.each(['down', 'not a bracket'] as const)(
    'gives the stored copy with its age when the feed is %s',
    async (failure) => {
      await device('mid-round1-live').store.resultsFor(2026)
      const second = device(failure)
      second.state.time = NOON + 45 * MINUTE

      const loaded = await second.store.resultsFor(2026)

      expect(second.state.fetches).toBe(1)
      expect(loaded.results.teams['tcu']).toEqual({ roundsWon: [1], eliminated: false, lostPlayIn: false })
      expect(loaded.results.teams['ohio-st'].eliminated).toBe(true)
      expect(loaded).toMatchObject({ fetchedAt: NOON, ageMs: 45 * MINUTE, fetchFailed: true })
    },
  )

  it('leaves the stored copy as it was for the next device', async () => {
    await device('mid-round1-live').store.resultsFor(2026)
    const second = device('not a bracket')
    second.state.time = NOON + 1 * MINUTE
    await second.store.resultsFor(2026, { force: true })
    const third = device('down')
    third.state.time = NOON + 2 * MINUTE

    const loaded = await third.store.resultsFor(2026)

    expect(third.state.fetches).toBe(0)
    expect(loaded.results.teams['tcu'].roundsWon).toEqual([1])
    expect(loaded).toMatchObject({ fetchedAt: NOON, ageMs: 2 * MINUTE, fetchFailed: false })
  })

  it('gives every team as not played when nothing has ever been stored', async () => {
    const first = device('down')

    const loaded = await first.store.resultsFor(2026)

    expect(Object.keys(loaded.results.teams)).toHaveLength(68)
    for (const team of Object.values(loaded.results.teams)) {
      expect(team).toEqual({ roundsWon: [], eliminated: false, lostPlayIn: false })
    }
    expect(loaded).toMatchObject({ fetchedAt: null, ageMs: null, fetchFailed: true })
  })

  it('is followed by a fetch on the next ask, however soon', async () => {
    const only = device('down')
    await only.store.resultsFor(2026)
    only.state.feed = 'complete'

    const loaded = await only.store.resultsFor(2026)

    expect(only.state.fetches).toBe(2)
    expect(loaded.results.teams['michigan'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
    expect(loaded.fetchFailed).toBe(false)
  })
})

describe('a correction stored by hand', () => {
  // The feed has Michigan beating UConn in game 701, the championship game.
  const uconnWon = { '701': { winner: 'uconn', loser: 'michigan' } }

  it('shows in the results of a fetch made after it', async () => {
    const first = device('complete')
    await correctByHand(first.firestore, uconnWon)

    const loaded = await first.store.resultsFor(2026)

    expect(first.state.fetches).toBe(1)
    expect(loaded.results.teams['uconn']).toEqual({
      roundsWon: [1, 2, 3, 4, 5, 6],
      eliminated: false,
      lostPlayIn: false,
    })
    expect(loaded.results.teams['michigan']).toEqual({ roundsWon: [1, 2, 3, 4, 5], eliminated: true, lostPlayIn: false })
  })

  it('is still there after later fetches, on every device', async () => {
    const first = device('mid-round1-live')
    await first.store.resultsFor(2026)
    await correctByHand(first.firestore, uconnWon)
    first.state.feed = 'complete'

    await first.store.resultsFor(2026, { force: true })
    await first.store.resultsFor(2026, { force: true })
    const second = device('complete')
    second.state.time = NOON + 30 * MINUTE
    const fetchedLater = await second.store.resultsFor(2026)
    const third = device('down')
    third.state.time = NOON + 31 * MINUTE
    const reused = await third.store.resultsFor(2026)

    expect(second.state.fetches).toBe(1)
    expect(third.state.fetches).toBe(0)
    for (const loaded of [fetchedLater, reused]) {
      expect(loaded.results.teams['uconn'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
      expect(loaded.results.teams['michigan']).toEqual({ roundsWon: [1, 2, 3, 4, 5], eliminated: true, lostPlayIn: false })
      // Every other game is as the feed has it.
      expect(loaded.results.teams['arizona']).toEqual({ roundsWon: [1, 2, 3, 4], eliminated: true, lostPlayIn: false })
    }
  })

  it('takes effect on a stored copy without waiting for a fetch', async () => {
    const first = device('complete')
    await first.store.resultsFor(2026)
    await correctByHand(first.firestore, uconnWon)
    first.state.time = NOON + 1 * MINUTE

    const loaded = await first.store.resultsFor(2026)

    expect(first.state.fetches).toBe(1)
    expect(loaded.results.teams['uconn'].eliminated).toBe(false)
    expect(loaded.results.teams['michigan'].eliminated).toBe(true)
  })

  it('applies when the feed cannot be fetched and has never been', async () => {
    const first = device('down')
    await correctByHand(first.firestore, { '101': { winner: 'howard', loser: 'umbc' } })

    const loaded = await first.store.resultsFor(2026)

    expect(loaded.results.teams['umbc']).toEqual({ roundsWon: [], eliminated: true, lostPlayIn: true })
    expect(loaded).toMatchObject({ fetchedAt: null, fetchFailed: true })
  })

  it('that names an unknown team is reported with the results', async () => {
    const first = device('complete')
    await correctByHand(first.firestore, { '701': { winner: 'connecticut', loser: 'michigan' } })

    const loaded = await first.store.resultsFor(2026)

    expect(loaded.results.errors).toEqual([
      'The correction for game 701 names a team "connecticut" that is not in the 2026 bracket.',
    ])
    expect(loaded.results.teams['michigan'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
  })
})

describe('a year the app ships no bracket for', () => {
  it('is refused', async () => {
    await expect(device().store.resultsFor(1999)).rejects.toThrow('The app has no bracket for 1999.')
  })
})
