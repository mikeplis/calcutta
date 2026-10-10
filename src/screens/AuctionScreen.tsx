import { RECENT_AUCTIONS_PATH } from '../connection/links'
import { goTo } from './navigation'
import { Button, Screen } from './components/ui'
import { LobbyScreen } from './LobbyScreen'
import { useAuction } from './useAuction'

/**
 * Everything at an auction's link. Which screen shows depends on the stage of
 * the auction, so every stage shares the one link.
 */
export function AuctionScreen(props: { auctionId: string; adminKey: string | null }) {
  const { view, auction } = useAuction(props.auctionId, props.adminKey)

  switch (view.status) {
    case 'loading':
      return <Screen title="Calcutta" subtitle="Opening the auction…" children={null} />
    case 'missing':
      return (
        <Screen title="Calcutta" subtitle="There is no auction at this link. Check that you have the whole link.">
          <Button quiet onClick={() => goTo('/')}>
            Create an auction
          </Button>
          <Button quiet onClick={() => goTo(RECENT_AUCTIONS_PATH)}>
            Recent auctions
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
      }
  }
}
