import { doc, getDoc, setDoc, terminate, type Firestore } from 'firebase/firestore'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { clearDocument } from '../testing/clearing'
import { shutDownDevices, startDevice } from '../testing/devices'
import { savedFeed, type SavedFeed } from './fixtures/feeds'
import type { DecidedGames } from './results'
import { storedResults } from './storedResults'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const NOON = Date.UTC(2026, 2, 19, 12)

type FeedNow = SavedFeed | 'down' | 'not a bracket' | 'a schedule without teams'

/** A door that stays shut until `open` is called. */
function door() {
  let open = () => {}
  const opened = new Promise<void>((resolve) => (open = resolve))
  return { open, opened }
}

/** A device with its own clock and its own line to the feed, both in the test's hands. */
function device(feedNow: FeedNow = 'complete') {
  const { firestore } = startDevice()
  const state = { feed: feedNow, time: NOON, fetches: 0, askedForFresh: [] as boolean[] }
  let held: { asked: () => void; released: Promise<void> } | null = null
  const store = storedResults({
    firestore,
    now: () => state.time,
    fetchFeed: async (year, fresh) => {
      state.fetches += 1
      state.askedForFresh.push(fresh)
      if (year !== 2026) throw new Error(`Asked the feed for ${year}.`)
      const answer = state.feed
      const hold = held
      held = null
      hold?.asked()
      await hold?.released
      if (answer === 'down') throw new Error('The feed is down.')
      if (answer === 'not a bracket') return 'Resource not found'
      if (answer === 'a schedule without teams') {
        return { championships: [{ year, games: [{ bracketPositionId: 201, teams: [] }] }] }
      }
      return savedFeed(answer)
    },
  })

  /**
   * Asks for results and comes back once the feed has been called, with the
   * feed's answer on its way. The answer is what the feed says now, however
   * late `arrives` delivers it.
   */
  async function ask(says: FeedNow, options?: { force?: boolean }) {
    const asked = door()
    const released = door()
    held = { asked: asked.open, released: released.opened }
    state.feed = says
    const results = store.resultsFor(2026, options)
    await asked.opened
    return {
      arrives: () => {
        released.open()
        return results
      },
    }
  }

  return { firestore, state, store, ask }
}

/** What a device that has only just opened the page is given, without calling the feed. */
async function onANewDevice(time = NOON) {
  const opened = device('down')
  opened.state.time = time
  const loaded = await opened.store.resultsFor(2026)
  expect(opened.state.fetches).toBe(0)
  return loaded
}

/** What the README tells a developer to do in the Firebase console. */
async function correctByHand(firestore: Firestore, corrections: DecidedGames) {
  await setDoc(doc(firestore, 'results', '2026'), { corrections }, { merge: true })
}

beforeEach(async () => {
  // Results are stored once per year, so every test here shares one document.
  await clearDocument('results/2026')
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

describe('a Refresh and an ordinary fetch that overlap', () => {
  const refresh = { force: true }
  const finished = { roundsWon: [1, 2, 3, 4, 5, 6], eliminated: false, lostPlayIn: false }

  it.each([
    { label: 'it begins last and answers first', begins: 'ordinary', answers: 'Refresh' },
    { label: 'it begins last and answers last', begins: 'ordinary', answers: 'ordinary' },
    { label: 'it begins first and answers first', begins: 'Refresh', answers: 'Refresh' },
    { label: 'it begins first and answers last', begins: 'Refresh', answers: 'ordinary' },
  ])('keep what Refresh found when $label', async (first) => {
    const polling = device()
    const refreshing = device()
    const askOrdinary = () => polling.ask('mid-round1-live')
    const askRefresh = () => refreshing.ask('complete', refresh)
    let ordinary, forced
    if (first.begins === 'ordinary') {
      ordinary = await askOrdinary()
      forced = await askRefresh()
    } else {
      forced = await askRefresh()
      ordinary = await askOrdinary()
    }

    if (first.answers === 'ordinary') await ordinary.arrives()
    const refreshed = await forced.arrives()
    const polled = await ordinary.arrives()

    expect(refreshed.results.teams['michigan']).toEqual(finished)
    if (first.answers === 'Refresh') expect(polled.results.teams['michigan']).toEqual(finished)
    expect((await onANewDevice()).results.teams['michigan']).toEqual(finished)
    expect([polling.state.fetches, refreshing.state.fetches]).toEqual([1, 1])
  })

  it('keep what Refresh found when both are on one device', async () => {
    const only = device()
    const ordinary = await only.ask('mid-round1-live')
    const forced = await only.ask('complete', refresh)

    await forced.arrives()
    const polled = await ordinary.arrives()

    expect(polled.results.teams['michigan']).toEqual(finished)
    expect((await onANewDevice()).results.teams['michigan']).toEqual(finished)
  })

  it.each([
    ['an hour ahead', NOON + HOUR],
    ['an hour behind', NOON - HOUR],
    ['at the same time', NOON],
  ])('keep what Refresh found when the other device has its clock %s', async (_, time) => {
    const polling = device()
    polling.state.time = time
    const ordinary = await polling.ask('mid-round1-live')
    const refreshing = device('complete')

    await refreshing.store.resultsFor(2026, refresh)
    const polled = await ordinary.arrives()

    expect(polled).toMatchObject({ fetchedAt: NOON, ageMs: Math.max(0, time - NOON), fetchFailed: false })
    const opened = await onANewDevice()
    expect(opened.results.teams['michigan']).toEqual(finished)
    expect(opened.fetchedAt).toBe(NOON)
  })

  it('keep what Refresh found even when it has fewer games', async () => {
    const polling = device()
    const ordinary = await polling.ask('complete')

    await device('mid-round1-live').store.resultsFor(2026, refresh)
    const polled = await ordinary.arrives()

    for (const loaded of [polled, await onANewDevice()]) {
      expect(loaded.results.teams['michigan'].roundsWon).toEqual([])
      expect(loaded.results.teams['tcu'].roundsWon).toEqual([1])
    }
  })

  it('give what Refresh found, with no warning, when the ordinary one fails after it', async () => {
    const ordinary = await device().ask('down')

    await device('complete').store.resultsFor(2026, refresh)
    const polled = await ordinary.arrives()

    expect(polled.results.teams['michigan']).toEqual(finished)
    expect(polled).toMatchObject({ fetchedAt: NOON, fetchFailed: false })
  })

  it('keep what the ordinary one found when Refresh fails', async () => {
    const ordinary = await device().ask('complete')
    const forced = await device().ask('down', refresh)

    const polled = await ordinary.arrives()
    const refreshed = await forced.arrives()

    expect(polled.results.teams['michigan']).toEqual(finished)
    expect(refreshed.results.teams['michigan']).toEqual(finished)
    expect(refreshed).toMatchObject({ fetchedAt: NOON, fetchFailed: true })
    expect((await onANewDevice()).results.teams['michigan']).toEqual(finished)
  })
})

describe('two Refreshes that overlap', () => {
  const refresh = { force: true }

  it.each(['older', 'newer'])('keep what the newer one found when the %s one answers first', async (answersFirst) => {
    // The feed took back every later win between the two, so more games is not newer.
    const older = await device().ask('complete', refresh)
    const newer = await device().ask('mid-round1-live', refresh)

    if (answersFirst === 'older') await older.arrives()
    const fromNewer = await newer.arrives()
    const fromOlder = await older.arrives()

    expect(fromNewer.results.teams['michigan'].roundsWon).toEqual([])
    if (answersFirst === 'newer') expect(fromOlder.results.teams['michigan'].roundsWon).toEqual([])
    expect((await onANewDevice()).results.teams['michigan'].roundsWon).toEqual([])
  })

  it('keep what the older one found when the newer one fails', async () => {
    const older = await device().ask('complete', refresh)
    const newer = await device().ask('down', refresh)

    await newer.arrives()
    const fromOlder = await older.arrives()

    expect(fromOlder.results.teams['michigan'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
    expect((await onANewDevice()).results.teams['michigan'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
  })
})

describe('a whole auction pressing Refresh at once', () => {
  it('clears failed requests and leaves an earlier Refresh free to finish', { timeout: 20_000 }, async () => {
    const pending = await device().ask('complete', { force: true })
    const table = Array.from({ length: 14 }, () => device('down'))

    const loaded = await Promise.all(table.map((each) => each.store.resultsFor(2026, { force: true })))

    expect(loaded.every((answer) => answer.fetchFailed)).toBe(true)
    const saved = await getDoc(doc(table[0].firestore, 'results', '2026'))
    expect(Object.keys(saved.data()?.refreshing ?? {})).toHaveLength(1)
    const result = await pending.arrives()
    expect(result.results.teams['michigan'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('gives every device what the feed says', { timeout: 20_000 }, async () => {
    const table = Array.from({ length: 14 }, () => device('complete'))

    const loaded = await Promise.all(table.map((each) => each.store.resultsFor(2026, { force: true })))

    for (const given of loaded) {
      expect(given.results.teams['michigan'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
      expect(given.fetchFailed).toBe(false)
    }
    expect(table.map((each) => each.state.fetches)).toEqual(table.map(() => 1))
  })
})

describe('two ordinary fetches that overlap', () => {
  it('keep what the first to answer found', async () => {
    const slow = await device().ask('mid-round1-live')

    await device('complete').store.resultsFor(2026)
    const late = await slow.arrives()

    for (const loaded of [late, await onANewDevice()]) {
      expect(loaded.results.teams['michigan'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
    }
  })
})

describe('a fetch that fails', () => {
  it('clears a failed Refresh from the shared document', async () => {
    const { firestore, store } = device('down')
    await store.resultsFor(2026, { force: true })
    const saved = await getDoc(doc(firestore, 'results', '2026'))
    expect(saved.data()?.refreshing ?? {}).toEqual({})
  })

  it.each(['down', 'not a bracket', 'a schedule without teams'] as const)(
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

describe('a database that cannot be reached', () => {
  it.each([
    ['an ordinary fetch', false],
    ['a Refresh', true],
  ])('keeps %s from calling the feed, and the results say so', async (_, force) => {
    const only = device('complete')
    await terminate(only.firestore)

    const loaded = await only.store.resultsFor(2026, { force })

    expect(only.state.fetches).toBe(0)
    expect(loaded.results.teams['michigan'].roundsWon).toEqual([])
    expect(loaded).toMatchObject({ fetchedAt: null, ageMs: null, fetchFailed: true })
  })

  it('once the feed has been called, still gives this device what the feed said', async () => {
    const only = device()
    const asked = await only.ask('complete', { force: true })
    await terminate(only.firestore)

    const loaded = await asked.arrives()

    expect(loaded.results.teams['michigan'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
    expect(loaded).toMatchObject({ fetchedAt: NOON, fetchFailed: false })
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

  it.each([
    ['an ordinary fetch', false, 'complete'],
    ['a Refresh', true, 'complete'],
    ['a Refresh that fails', true, 'down'],
  ] as const)('made during %s shows in its results, and stays', async (_, force, says) => {
    await device('complete').store.resultsFor(2026)
    const fetching = device()
    fetching.state.time = NOON + 10 * MINUTE
    const asked = await fetching.ask(says, { force })
    await correctByHand(fetching.firestore, uconnWon)

    const loaded = await asked.arrives()

    for (const given of [loaded, await onANewDevice()]) {
      expect(given.results.teams['uconn'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
      expect(given.results.teams['michigan'].eliminated).toBe(true)
    }
  })

  it('survives a Refresh and the older fetch it overtook', async () => {
    const ordinary = await device().ask('mid-round1-live')
    const refreshing = device('complete')
    await correctByHand(refreshing.firestore, uconnWon)

    await refreshing.store.resultsFor(2026, { force: true })
    const polled = await ordinary.arrives()

    for (const given of [polled, await onANewDevice()]) {
      expect(given.results.teams['uconn'].roundsWon).toEqual([1, 2, 3, 4, 5, 6])
      expect(given.results.teams['michigan'].eliminated).toBe(true)
    }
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
