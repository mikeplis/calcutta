import type { Me, OpenAuction } from '../../connection/connection'
import type { Bidding, Player } from '../../rules/auction'
import { BidControls } from './BidControls'

/**
 * Decides whether this device gets bid and pass controls. It does only when
 * the player it is has the turn. Every other device waits and sees none.
 */
export function TurnControls(props: { auction: OpenAuction; players: Player[]; bidding: Bidding; me: Me }) {
  const { bidding, me } = props
  if (me.player === null || me.player.id !== bidding.turnPlayerId) return null

  // A new turn starts with new controls, so a half-typed bid never carries over.
  const turn = `${bidding.lotId} ${bidding.minimumBid} ${bidding.turnPlayerId}`
  return <BidControls key={turn} auction={props.auction} player={me.player} bidding={bidding} />
}
