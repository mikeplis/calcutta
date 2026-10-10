// How an auction is addressed. There is no router: the auction link is
// `/a/<auction id>`, and the admin link is the same address with
// `?admin=<admin key>`. Hosting rewrites every path to the app, so both open
// directly. The auctions this device has visited are listed at `/recent`.

export type Page =
  | { page: 'create' }
  | { page: 'recent' }
  | { page: 'auction'; auctionId: string; adminKey: string | null }

export const RECENT_AUCTIONS_PATH = '/recent'

export function auctionPath(auctionId: string): string {
  return `/a/${encodeURIComponent(auctionId)}`
}

/** The link the group shares. `origin` is like `https://calcutta-bid.web.app`. */
export function auctionLink(origin: string, auctionId: string): string {
  return `${origin}${auctionPath(auctionId)}`
}

/** The private link that makes a device the admin. */
export function adminLink(origin: string, auctionId: string, adminKey: string): string {
  return `${auctionLink(origin, auctionId)}?admin=${encodeURIComponent(adminKey)}`
}

/** Which page an address shows. Takes the `pathname` and `search` of a location. */
export function pageAt(location: { pathname: string; search: string }): Page {
  const match = /^\/a\/([^/]+)\/?$/.exec(location.pathname)
  if (match === null) {
    return /^\/recent\/?$/.test(location.pathname) ? { page: 'recent' } : { page: 'create' }
  }
  return {
    page: 'auction',
    auctionId: decodeURIComponent(match[1]),
    adminKey: new URLSearchParams(location.search).get('admin'),
  }
}
