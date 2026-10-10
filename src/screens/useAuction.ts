import { useSyncExternalStore } from 'react'
import type { AuctionView, OpenAuction } from '../connection/connection'
import { connection } from '../connection/thisDevice'

/**
 * The auction at a link, kept current. `view` is what to draw, and `auction`
 * is what to send actions back through. Screens hold no auction state beyond
 * this.
 */
export function useAuction(auctionId: string): { view: AuctionView; auction: OpenAuction } {
  const auction = connection.openAuction(auctionId)
  const view = useSyncExternalStore(auction.subscribe, auction.current)
  return { view, auction }
}
