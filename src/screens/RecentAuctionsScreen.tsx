import { auctionPath } from '../connection/links'
import { connection } from '../connection/thisDevice'
import { goTo } from './navigation'
import { Button, Screen, Section } from './components/ui'

/** The auctions this device has visited, each leading back to its link. */
export function RecentAuctionsScreen() {
  const recent = connection.recentAuctions()

  return (
    <Screen title="Recent auctions" subtitle="The auctions this device has opened.">
      <Section title={`Auctions (${recent.length})`}>
        {recent.length === 0 ? (
          <p className="text-slate-400">This device has not opened an auction yet.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {recent.map((auction) => (
              <li key={auction.auctionId}>
                <Button
                  quiet
                  className="flex w-full flex-col gap-0.5 text-left"
                  onClick={() => goTo(auctionPath(auction.auctionId))}
                >
                  <span className="break-words">{auction.name}</span>
                  <span className="text-sm font-normal text-slate-400">Last opened {dayOf(auction.visitedAt)}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Button quiet onClick={() => goTo('/')}>
        Create an auction
      </Button>
    </Screen>
  )
}

function dayOf(time: number): string {
  return new Date(time).toLocaleDateString(undefined, { dateStyle: 'medium' })
}
