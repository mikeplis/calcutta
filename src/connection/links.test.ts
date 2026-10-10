import { describe, expect, it } from 'vitest'
import { adminLink, auctionLink, pageAt, RECENT_AUCTIONS_PATH } from './links'

const origin = 'https://calcutta-bid.web.app'

function at(link: string) {
  const { pathname, search } = new URL(link)
  return pageAt({ pathname, search })
}

describe('the links to an auction', () => {
  it('lead from the auction link back to that auction, with no admin key', () => {
    expect(at(auctionLink(origin, 'abc123'))).toEqual({ page: 'auction', auctionId: 'abc123', adminKey: null })
  })

  it('lead from the admin link to the same auction, carrying the admin key', () => {
    expect(at(adminLink(origin, 'abc123', 'secret-key'))).toEqual({
      page: 'auction',
      auctionId: 'abc123',
      adminKey: 'secret-key',
    })
  })

  it('keep the admin key out of the auction link', () => {
    expect(auctionLink(origin, 'abc123')).toBe('https://calcutta-bid.web.app/a/abc123')
  })

  it('still lead to the auction with a trailing slash or extra query added by a messaging app', () => {
    expect(at('https://calcutta-bid.web.app/a/abc123/?fbclid=xyz')).toEqual({
      page: 'auction',
      auctionId: 'abc123',
      adminKey: null,
    })
  })
})

describe('the recent auctions address', () => {
  it('is the recent auctions page, with or without a trailing slash', () => {
    expect(at(`${origin}${RECENT_AUCTIONS_PATH}`)).toEqual({ page: 'recent' })
    expect(at('https://calcutta-bid.web.app/recent/')).toEqual({ page: 'recent' })
  })
})

describe('any other address', () => {
  it('is the create page', () => {
    expect(at('https://calcutta-bid.web.app/')).toEqual({ page: 'create' })
    expect(at('https://calcutta-bid.web.app/somewhere/else')).toEqual({ page: 'create' })
    expect(at('https://calcutta-bid.web.app/a/')).toEqual({ page: 'create' })
  })
})
