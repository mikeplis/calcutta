import type { Me, OpenAuction } from '../../connection/connection'
import type { Bidding } from '../../rules/auction'
import { BidControls } from './BidControls'

/**
 * The bid and pass controls, for the player this device can take the turn for.
 * A player's device gets them on that player's turn. An admin device gets them
 * on every turn: its own as any player would, and another player's labelled
 * with that player's name. Every other device waits and sees none.
 */
export function TurnControls(props: { onThisDevice: OpenAuction; bidding: Bidding; me: Me }) {
  const { bidding } = props
  const taker = props.me.turnTaker
  if (taker === null) return null

  return (
    <BidControls
      key={String(taker.byAdmin)}
      onThisDevice={props.onThisDevice}
      player={taker.player}
      bidding={bidding}
      byAdmin={taker.byAdmin}
    />
  )
}
