// Waiting for a device to see something, for the emulator tests. A test says
// what a device should come to see and these resolve once it does, or the
// test times out.

import type { AuctionView, OpenAuction, OpenView } from '../connection/connection'

/** What `auction` shows on its device once `isWhatWeWant` is true of it. */
export function seenOn(auction: OpenAuction, isWhatWeWant: (view: AuctionView) => boolean): Promise<AuctionView> {
  return new Promise((resolve) => {
    const stopWatching = auction.subscribe(look)
    function look() {
      const view = auction.current()
      if (!isWhatWeWant(view)) return
      stopWatching()
      resolve(view)
    }
    look()
  })
}

/** The auction on its device once it has loaded and, if asked, once `isWhatWeWant` is true of it. */
export async function auctionOn(
  auction: OpenAuction,
  isWhatWeWant: (view: OpenView) => boolean = () => true,
): Promise<OpenView> {
  const view = await seenOn(auction, (seen) => seen.status === 'open' && isWhatWeWant(seen))
  if (view.status !== 'open') throw new Error('The auction did not open.')
  return view
}
