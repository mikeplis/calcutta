import { RECENT_AUCTIONS_PATH } from '../connection/links'
import { AuctionPage } from './auction/AuctionPage'
import { useSoundArmedByTouch } from './auction/turnSound'
import { AuctionCompleteScreen } from './AuctionCompleteScreen'
import { AuctionStartedScreen } from './AuctionStartedScreen'
import { goTo } from './navigation'
import { Button, Screen } from './components/ui'
import { LobbyScreen } from './LobbyScreen'
import { useAuction } from './useAuction'

/**
 * Everything at an auction's link. Which screen shows depends on the stage of
 * the auction, so every stage shares the one link.
 */
export function AuctionScreen(props: { auctionId: string; adminKey: string | null }) {
  const { view, onThisDevice } = useAuction(props.auctionId, props.adminKey)
  // From the lobby on, so the turn sound works for a player who never touches the auction page.
  useSoundArmedByTouch()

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
          return <LobbyScreen view={view} onThisDevice={onThisDevice} />
        case 'bidding':
          // A device that is nobody here is asked who it is before it sees the
          // auction. The admin is never asked: they may be running it without playing.
          if (view.me.player === null && !view.me.isAdmin && !view.me.isSpectator) {
            return <AuctionStartedScreen view={view} onThisDevice={onThisDevice} />
          }
          return <AuctionPage view={view} onThisDevice={onThisDevice} />
        case 'complete':
          // Nobody is asked who they are here: the outcome is for any visitor.
          return <AuctionCompleteScreen view={view} onThisDevice={onThisDevice} />
      }
  }
}
