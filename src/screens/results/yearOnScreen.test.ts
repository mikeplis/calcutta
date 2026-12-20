import { describe, expect, it } from 'vitest'
import type { YearResults } from '../../results/storedResults'
import { openYear } from './yearOnScreen'

/** Results told apart by when they were fetched. */
function fetched(fetchedAt: number | null, fetchFailed = false): YearResults {
  return { results: { teams: {}, errors: [] }, fetchedAt, ageMs: fetchedAt === null ? null : 0, fetchFailed }
}

const MID_ROUND = fetched(1)
const COMPLETE = fetched(2)

/** Lets every answer already given reach the page. */
const settled = () => new Promise((resolve) => setTimeout(resolve))

/** A results page whose asks are answered by the test, in whatever order it likes. */
function page() {
  const asks: { year: number; force: boolean; answer: (with_: YearResults) => Promise<unknown>; reject: () => Promise<unknown> }[] = []
  const screen = { latest: null as YearResults | null, refreshing: false }
  const open = (year: number) =>
    openYear(year, {
      resultsFor: (asked, { force = false } = {}) =>
        new Promise((resolve, reject) => {
          asks.push({
            year: asked,
            force,
            answer: (latest) => (resolve(latest), settled()),
            reject: () => (reject(new Error('No bracket.')), settled()),
          })
        }),
      show: (latest) => (screen.latest = latest),
      setRefreshing: (refreshing) => (screen.refreshing = refreshing),
    })
  return { asks, screen, open }
}

describe('a Refresh and an ordinary check that overlap', () => {
  it('leave what Refresh found on screen when the older check answers last', async () => {
    const { asks, screen, open } = page()
    const year = open(2026)
    year.check()
    year.refresh()

    await asks[1].answer(COMPLETE)
    await asks[0].answer(MID_ROUND)

    expect(screen.latest).toEqual(COMPLETE)
  })

  it('leave what Refresh found on screen when it answers last', async () => {
    const { asks, screen, open } = page()
    const year = open(2026)
    year.refresh()
    year.check()

    await asks[1].answer(MID_ROUND)
    expect(screen.latest).toEqual(MID_ROUND)
    await asks[0].answer(COMPLETE)

    expect(screen.latest).toEqual(COMPLETE)
  })

  it('show no warning when the older check fails after Refresh succeeds', async () => {
    const { asks, screen, open } = page()
    const year = open(2026)
    year.check()
    year.refresh()

    await asks[1].answer(COMPLETE)
    await asks[0].answer(fetched(1, true))

    expect(screen.latest).toEqual(COMPLETE)
  })

  it('show what the check found when Refresh fails first', async () => {
    const { asks, screen, open } = page()
    const year = open(2026)
    year.check()
    year.refresh()

    await asks[1].answer(fetched(1, true))
    await asks[0].answer(COMPLETE)

    expect(screen.latest).toEqual(COMPLETE)
  })
})

describe('a check that follows a Refresh', () => {
  it('replaces it, whatever the time on it', async () => {
    const { asks, screen, open } = page()
    const year = open(2026)
    year.refresh()
    await asks[0].answer(COMPLETE)

    year.check()
    await asks[1].answer(MID_ROUND)

    expect(screen.latest).toEqual(MID_ROUND)
  })
})

describe('a fetch that fails', () => {
  it('shows the stored copy it was given, with the warning', async () => {
    const { asks, screen, open } = page()
    open(2026).check()

    await asks[0].answer(fetched(1, true))

    expect(screen.latest).toEqual(fetched(1, true))
  })

  it('keeps the results on screen and adds the warning when there was no reaching the stored copy', async () => {
    const { asks, screen, open } = page()
    const year = open(2026)
    year.check()
    await asks[0].answer(COMPLETE)

    year.check()
    await asks[1].answer(fetched(null, true))

    expect(screen.latest).toEqual({ ...COMPLETE, fetchFailed: true })
  })

  it('says so when there is nothing on screen to keep', async () => {
    const { asks, screen, open } = page()
    open(2026).check()

    await asks[0].answer(fetched(null, true))

    expect(screen.latest).toEqual(fetched(null, true))
  })
})

describe('the Refresh button', () => {
  it('is busy until its own fetch answers, and does nothing meanwhile', async () => {
    const { asks, screen, open } = page()
    const year = open(2026)
    year.check()
    year.refresh()
    year.refresh()

    await asks[0].answer(MID_ROUND)
    expect(screen.refreshing).toBe(true)
    expect(asks.map((ask) => ask.force)).toEqual([false, true])
    await asks[1].answer(COMPLETE)

    expect(screen.refreshing).toBe(false)
  })

  it('can be pressed again after a fetch that could not be answered', async () => {
    const { asks, screen, open } = page()
    const year = open(2026)
    year.refresh()

    await asks[0].reject()

    expect(screen.refreshing).toBe(false)
    expect(screen.latest).toBeNull()
  })
})

describe('moving to another year', () => {
  it('drops every answer still on its way for the year before', async () => {
    const { asks, screen, open } = page()
    const before = open(2026)
    before.check()
    before.refresh()
    before.close()
    open(2027).check()
    await asks[2].answer(COMPLETE)

    await asks[0].answer(MID_ROUND)
    await asks[1].answer(MID_ROUND)

    expect(asks.map((ask) => ask.year)).toEqual([2026, 2026, 2027])
    expect(screen.latest).toEqual(COMPLETE)
  })

  it('frees the Refresh button at once, and the old Refresh cannot free it again', async () => {
    const { asks, screen, open } = page()
    const before = open(2026)
    before.refresh()
    before.close()
    expect(screen.refreshing).toBe(false)
    open(2027).refresh()

    await asks[0].answer(MID_ROUND)
    expect(screen.refreshing).toBe(true)
    await asks[1].answer(COMPLETE)

    expect(screen.refreshing).toBe(false)
  })
})
