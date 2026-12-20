import { useCallback, useEffect, useRef, useState } from 'react'
import type { YearResults } from '../../results/storedResults'
import { results } from '../../results/thisDevice'
import { openYear, type YearOnScreen } from './yearOnScreen'

/** An open leaderboard asks for results again this often. */
const CHECK_EVERY_MS = 5 * 60 * 1000

/** How often the age on screen is brought up to date. */
const TICK_EVERY_MS = 30 * 1000

export interface ResultsOnScreen {
  /** The results of the tournament year, or null until the first answer arrives. */
  latest: YearResults | null
  /** The time now in milliseconds since the epoch, kept current so the age of the results can be drawn. */
  now: number
  /** True while Refresh is fetching. */
  refreshing: boolean
  /** Fetches from the feed now, whatever the age of the stored copy. */
  refresh: () => void
}

/**
 * The results of a tournament year, kept current while the page is open: asked
 * for at once, again every five minutes, and fetched afresh by `refresh`.
 * `year` must be a year the app ships a bracket for.
 */
export function useResults(year: number): ResultsOnScreen {
  const [answer, setAnswer] = useState<{ year: number; latest: YearResults } | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const [refreshing, setRefreshing] = useState(false)

  const open = useRef<YearOnScreen | null>(null)

  useEffect(() => {
    const onScreen = openYear(year, {
      resultsFor: results.resultsFor,
      show: (latest) => {
        // The page reports these in a line. The console keeps them for a developer.
        if (latest.results.errors.length > 0) {
          console.warn(`The ${year} tournament results had problems:`, latest.results.errors)
        }
        setAnswer({ year, latest })
        setNow(Date.now())
      },
      setRefreshing,
    })
    open.current = onScreen
    onScreen.check()
    const checking = setInterval(onScreen.check, CHECK_EVERY_MS)
    const ticking = setInterval(() => setNow(Date.now()), TICK_EVERY_MS)
    return () => {
      onScreen.close()
      clearInterval(checking)
      clearInterval(ticking)
    }
  }, [year])

  const refresh = useCallback(() => open.current?.refresh(), [])

  // An answer for another year is never drawn as this year's.
  return { latest: answer?.year === year ? answer.latest : null, now, refreshing, refresh }
}
