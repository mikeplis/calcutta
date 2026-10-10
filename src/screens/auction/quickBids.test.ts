import { describe, expect, it } from 'vitest'
import { amountTyped, quickBids } from './quickBids'

type Turn = Parameters<typeof quickBids>[0]

const amounts = (turn: Turn) => quickBids(turn).map((quick) => quick.amount)
const labels = (turn: Turn) => quickBids(turn).map((quick) => quick.label)

describe('quick buttons on a raise', () => {
  it('add $1, $5, $10 and $25 to the bid in the box', () => {
    const turn = { opening: false, typed: '11', minimumBid: 11, balance: 100 }

    expect(labels(turn)).toEqual(['+$1', '+$5', '+$10', '+$25'])
    expect(amounts(turn)).toEqual([12, 16, 21, 36])
  })

  it('add to what the player has already built up', () => {
    expect(amounts({ opening: false, typed: '16', minimumBid: 11, balance: 100 })).toEqual([17, 21, 26, 41])
  })

  it('never go above the balance', () => {
    expect(amounts({ opening: false, typed: '11', minimumBid: 11, balance: 20 })).toEqual([12, 16, 20, 20])
  })

  it('stay at the balance once the box is there', () => {
    expect(amounts({ opening: false, typed: '20', minimumBid: 11, balance: 20 })).toEqual([20, 20, 20, 20])
  })

  it('add to the minimum bid when the box is empty or is not a whole number', () => {
    expect(amounts({ opening: false, typed: '', minimumBid: 11, balance: 100 })).toEqual([12, 16, 21, 36])
    expect(amounts({ opening: false, typed: '12.5', minimumBid: 11, balance: 100 })).toEqual([12, 16, 21, 36])
  })

  it('never give less than the minimum bid', () => {
    expect(amounts({ opening: false, typed: '2', minimumBid: 11, balance: 100 })).toEqual([11, 11, 12, 27])
  })
})

describe('quick buttons during opening', () => {
  it('set $1, $5, $10 and $25 whatever is in the box', () => {
    const turn = { opening: true, typed: '7', minimumBid: 1, balance: 100 }

    expect(labels(turn)).toEqual(['$1', '$5', '$10', '$25'])
    expect(amounts(turn)).toEqual([1, 5, 10, 25])
  })

  it('offer the balance in place of the amounts above it, and say so', () => {
    const turn = { opening: true, typed: '1', minimumBid: 1, balance: 7 }

    expect(labels(turn)).toEqual(['$1', '$5', '$7'])
    expect(amounts(turn)).toEqual([1, 5, 7])
  })

  it('offer one button to a player with one dollar', () => {
    expect(labels({ opening: true, typed: '1', minimumBid: 1, balance: 1 })).toEqual(['$1'])
  })
})

describe('the amount typed in the bid box', () => {
  it('is the number typed', () => {
    expect(amountTyped('12')).toBe(12)
    expect(amountTyped(' 12 ')).toBe(12)
  })

  it('is not a number when the box is empty, so the rules refuse it', () => {
    expect(amountTyped('')).toBeNaN()
    expect(amountTyped('  ')).toBeNaN()
  })

  it('keeps a fraction as typed, so the rules refuse it', () => {
    expect(amountTyped('12.5')).toBe(12.5)
  })
})
