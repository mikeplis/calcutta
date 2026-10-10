import { describe, expect, it } from 'vitest'
import { bracketFor } from '../bracket/bracket'
import { auctionFrom, judge, type Action, type Auction } from '../rules/auction'
import { filledAuction } from './fillAuction'

const lots2026 = bracketFor(2026)?.lots.map((lot) => lot.id) ?? []

/** The auction `actions` add up to, having checked that the rules allow each one when it is made. */
function played(actions: readonly Action[], lots: readonly string[]): Auction {
  const sofar: Action[] = []
  for (const action of actions) {
    expect(judge(sofar, action, lots)).toEqual({ legal: true })
    sofar.push(action)
  }
  return auctionFrom(sofar, lots)
}

const fewLots = ['east-14-15-16', 'east-12-13', 'east-11', 'east-10', 'east-9']

describe('the actions that fill an auction', () => {
  it.each([
    { players: 2, startingBalance: 100, lots: lots2026 },
    { players: 8, startingBalance: 100, lots: lots2026 },
    { players: 14, startingBalance: 100, lots: lots2026 },
    { players: 20, startingBalance: 250, lots: lots2026 },
    { players: 3, startingBalance: 10, lots: fewLots },
    // A dollar a lot and nothing over.
    { players: 5, startingBalance: 1, lots: fewLots },
  ])(
    'are a legal auction that ends complete with every lot sold ($players players, starting balance $startingBalance)',
    ({ players, startingBalance, lots }) => {
      const auction = played(filledAuction({ players, tournamentYear: 2026, startingBalance, lots }), lots)

      expect(auction.stage).toBe('complete')
      expect(auction.players).toHaveLength(players)
      expect(auction.sold.map((lot) => lot.lotId)).toEqual(lots)
      expect(auction.startingBalance).toBe(startingBalance)
      expect(auction.tournamentYear).toBe(2026)
    },
  )

  it('are legal whatever the seed', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const auction = played(filledAuction({ players: 3, tournamentYear: 2026, lots: lots2026, seed }), lots2026)
      expect(auction.stage).toBe('complete')
      expect(auction.sold).toHaveLength(lots2026.length)
    }
  })

  it('start every player with the default balance of $100 unless told otherwise', () => {
    const auction = played(filledAuction({ players: 4, tournamentYear: 2026, lots: lots2026 }), lots2026)

    expect(auction.startingBalance).toBe(100)
  })

  it('give every player some lots, at prices that vary', () => {
    const auction = played(filledAuction({ players: 14, tournamentYear: 2026, lots: lots2026 }), lots2026)

    expect(auction.players.filter((player) => player.lots.length === 0)).toEqual([])
    expect(new Set(auction.sold.map((lot) => lot.price)).size).toBeGreaterThanOrEqual(8)
    expect(new Set(auction.players.map((player) => player.balance)).size).toBeGreaterThanOrEqual(5)
  })

  it('have more than one player bid on most lots', () => {
    const auction = played(filledAuction({ players: 8, tournamentYear: 2026, lots: lots2026 }), lots2026)

    const contested = lots2026.filter((lotId) => {
      const bids = auction.history.filter((entry) => entry.type === 'bid' && entry.lotId === lotId)
      return new Set(bids.map((entry) => entry.playerId)).size > 1
    })
    expect(contested.length).toBeGreaterThan(lots2026.length / 2)
  })

  it('are the same every time for the same seed, and differ between seeds', () => {
    const fill = (seed: number) => filledAuction({ players: 8, tournamentYear: 2026, lots: lots2026, seed })

    expect(fill(7)).toEqual(fill(7))
    expect(fill(7)).not.toEqual(fill(8))
  })

  it('cannot be made for fewer than two players', () => {
    expect(() => filledAuction({ players: 1, tournamentYear: 2026, lots: lots2026 })).toThrow(/at least 2 players/)
    expect(() => filledAuction({ players: 2.5, tournamentYear: 2026, lots: lots2026 })).toThrow(/at least 2 players/)
  })

  it('cannot be made when there is less than a dollar a lot between the players', () => {
    expect(() => filledAuction({ players: 2, tournamentYear: 2026, startingBalance: 2, lots: fewLots })).toThrow(
      /not enough money/,
    )
  })

  it('cannot be made with no lots to sell', () => {
    expect(() => filledAuction({ players: 4, tournamentYear: 1999, lots: [] })).toThrow(/no lots/)
  })
})
