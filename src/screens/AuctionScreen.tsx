import { useState } from 'react'
import { AuctionPagePlaceholder } from './AuctionPagePlaceholder'
import { AuctionStartedScreen } from './AuctionStartedScreen'
import { goTo } from './navigation'
import { Button, Screen } from './components/ui'
import { LobbyScreen } from './LobbyScreen'
import { useAuction } from './useAuction'

/**
 * Everything at an auction's link. Which screen shows depends on the stage of
 * the auction, so every stage shares the one link.
 */
export function AuctionScreen(props: { auctionId: string }) {
  const { view, auction } = useAuction(props.auctionId)
  // Chosen on this visit only. A reload asks again.
  const [watching, setWatching] = useState(false)

  switch (view.status) {
    case 'loading':
      return <Screen title="Calcutta" subtitle="Opening the auction…" children={null} />
    case 'missing':
      return (
        <Screen title="Calcutta" subtitle="There is no auction at this link. Check that you have the whole link.">
          <Button quiet onClick={() => goTo('/')}>
            Create an auction
          </Button>
        </Screen>
      )
    case 'failed':
      return (
        <Screen title="Calcutta" subtitle="The auction could not be opened. Check your connection.">
          <Button quiet onClick={() => window.location.reload()}>
            Try again
          </Button>
        </Screen>
      )
    case 'open':
      switch (view.auction.stage) {
        case 'lobby':
          return <LobbyScreen view={view} auction={auction} />
        case 'bidding':
          // A device that is nobody here is asked who it is before it sees the
          // auction. The admin is never asked: they may be running it without playing.
          if (view.me.player === null && !view.me.isAdmin && !watching) {
            return <AuctionStartedScreen view={view} auction={auction} onWatch={() => setWatching(true)} />
          }
          return <AuctionPagePlaceholder view={view} />
      }
  }
}
