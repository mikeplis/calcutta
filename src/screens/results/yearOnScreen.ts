import type { ResultsStore, YearResults } from '../../results/storedResults'

/** One tournament year's results on an open page. */
export interface YearOnScreen {
  /** Asks for results. A young stored copy will do. */
  check: () => void
  /** Fetches from the feed now. Does nothing while an earlier Refresh is still fetching. */
  refresh: () => void
  /** Ends it. No answer still on its way reaches the page. */
  close: () => void
}

/**
 * Asks for a year's results and puts the answers on the page. A check that
 * answers after results it did not know of have reached the page is dropped:
 * a Refresh may have gone past it. Nothing goes past a Refresh, because there
 * is one at a time.
 */
export function openYear(
  year: number,
  page: {
    resultsFor: ResultsStore['resultsFor']
    show: (latest: YearResults) => void
    setRefreshing: (refreshing: boolean) => void
  },
): YearOnScreen {
  let kept = 0
  let shown: YearResults | null = null
  let refreshing = false
  let closed = false

  async function ask(force: boolean): Promise<void> {
    const keptBefore = kept
    let latest: YearResults
    try {
      latest = await page.resultsFor(year, { force })
    } catch {
      // It rejects only for a year with no bracket, and then there is no leaderboard to draw.
      return
    }
    if (closed || (!force && kept !== keptBefore)) return
    if (!latest.fetchFailed) kept += 1
    // With the database out of reach the answer is empty, which is no reason to clear the page.
    const isEmpty = latest.fetchFailed && latest.fetchedAt === null
    shown = isEmpty && shown !== null && shown.fetchedAt !== null ? { ...shown, fetchFailed: true } : latest
    page.show(shown)
  }

  function setRefreshing(next: boolean): void {
    if (closed) return
    refreshing = next
    page.setRefreshing(next)
  }

  return {
    check: () => void ask(false),
    refresh: () => {
      if (refreshing) return
      setRefreshing(true)
      void ask(true).finally(() => setRefreshing(false))
    },
    close: () => {
      setRefreshing(false)
      closed = true
    },
  }
}
