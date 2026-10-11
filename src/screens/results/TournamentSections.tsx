import type { Bracket } from '../../bracket/bracket'
import { leaderboardFor } from '../../leaderboard/leaderboard'
import type { Auction } from '../../rules/auction'
import { LeaderboardSection } from './LeaderboardSection'
import { StillAliveSection } from './StillAliveSection'
import { useResults } from './useResults'

/**
 * How the auction is doing in its tournament: the leaderboard, then the
 * teams still alive and the champion owner. The results are always those of
 * the bracket's year, which is the auction's own tournament year.
 */
export function TournamentSections(props: { auction: Auction; bracket: Bracket }) {
  const results = useResults(props.bracket.year)
  // Until the first results arrive there are no points or statuses to show, only that they are on their way.
  const leaderboard =
    results.latest === null ? null : leaderboardFor(props.auction, props.bracket, results.latest.results)

  return (
    <>
      <LeaderboardSection players={leaderboard?.players ?? []} results={results} />
      {leaderboard !== null && (
        <StillAliveSection stillAlive={leaderboard.stillAlive} champion={leaderboard.champion} />
      )}
    </>
  )
}
