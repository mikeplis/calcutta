import type { Me, OpenAuction } from '../../connection/connection'
import type { Bidding, Player } from '../../rules/auction'
import { BidControls } from './BidControls'
import { turnTakerOn } from './turnTaker'

/**
 * Decides whether this device gets bid and pass controls, and for whom. A
 * player's device gets them on that player's turn. An admin device gets them
 * on every turn: its own as any player would, and another player's labelled
 * with that player's name. Every other device waits and sees none.
 */
export function TurnControls(props: { onThisDevice: OpenAuction; players: Player[]; bidding: Bidding; me: Me }) {
  const { bidding } = props
  const taker = turnTakerOn(props.me, { players: props.players, bidding })
  if (taker === null) return null

  // A new turn starts with new controls, so a half-typed bid never carries over.
  const turn = `${bidding.lotId} ${bidding.minimumBid} ${bidding.turnPlayerId} ${taker.byAdmin}`
  return (
    <BidControls
      key={turn}
      onThisDevice={props.onThisDevice}
      player={taker.player}
      bidding={bidding}
      byAdmin={taker.byAdmin}
    />
  )
}
