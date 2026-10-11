import type { OpenAuction, OpenView } from '../connection/connection'
import { Screen } from './components/ui'
import { ChooseWhoYouAre } from './WhoYouAre'

/**
 * What a device with no memory of the auction sees once it has started: it is
 * too late to join, so the device says which existing player it is, or watches.
 */
export function AuctionStartedScreen(props: { view: OpenView; onThisDevice: OpenAuction }) {
  const { auction } = props.view

  return (
    <Screen title={auction.name} subtitle="This auction has started, so nobody new can join.">
      <ChooseWhoYouAre
        players={auction.players}
        onThisDevice={props.onThisDevice}
        title="Which one are you?"
        note="If you are already in this auction, tap your name to carry on."
      />
    </Screen>
  )
}
