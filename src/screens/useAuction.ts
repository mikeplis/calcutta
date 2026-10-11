import { useEffect, useSyncExternalStore } from 'react'
import type { AuctionView, OpenAuction } from '../connection/connection'
import { auctionPath } from '../connection/links'
import { connection } from '../connection/thisDevice'
import { replaceAddress } from './navigation'

/**
 * The auction at a link, kept current. `view` is what to draw, and
 * `onThisDevice` is what to send actions back through. Screens hold no auction state beyond
 * this.
 *
 * `adminKey` is the key in the address when the admin link was opened. It is
 * handed to the connection, which makes this device the admin, and then taken
 * out of the address bar so the admin cannot share it by copying the address.
 */
export function useAuction(
  auctionId: string,
  adminKey: string | null = null,
): { view: AuctionView; onThisDevice: OpenAuction } {
  const onThisDevice = connection.openAuction(auctionId)
  const view = useSyncExternalStore(onThisDevice.subscribe, onThisDevice.current)
  useEffect(() => {
    if (adminKey === null) return
    connection.openAuction(auctionId, adminKey)
    replaceAddress(auctionPath(auctionId))
  }, [auctionId, adminKey])
  return { view, onThisDevice }
}
