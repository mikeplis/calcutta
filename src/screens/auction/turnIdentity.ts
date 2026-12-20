import type { Auction } from '../../rules/auction'

export function turnIdentity(auction: Pick<Auction, 'bidding' | 'history'>): string | null {
  const { bidding, history } = auction
  if (bidding === null) return null
  return `${history.length} ${bidding.lotId} ${bidding.turnPlayerId} ${bidding.minimumBid}`
}
