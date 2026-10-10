import { describe, expect, it } from 'vitest'
import { after, bid, id, LOTS, pass, refused, table } from '../testing/table'
import { auctionFrom, judge, type Action } from './auction'

describe('the history', () => {
  it('is empty in the lobby and at Start', () => {
    expect(auctionFrom(table(3).slice(0, -1), LOTS).history).toEqual([])
    expect(auctionFrom(table(3), LOTS).history).toEqual([])
  })

  it('records a bid with its lot, player and amount', () => {
    expect(auctionFrom([...table(3), bid('Dad', 5)], LOTS).history).toEqual([
      { type: 'bid', lotId: 'east-14-15-16', playerId: 'player-1', amount: 5, byAdmin: false },
    ])
  })

  it('records a pass with its lot and player, during opening and after', () => {
    expect(auctionFrom([...table(3), pass('Dad'), bid('Mike', 2), pass('Sue')], LOTS).history).toEqual([
      { type: 'passed', lotId: 'east-14-15-16', playerId: 'player-1', byAdmin: false },
      { type: 'bid', lotId: 'east-14-15-16', playerId: 'player-2', amount: 2, byAdmin: false },
      { type: 'passed', lotId: 'east-14-15-16', playerId: 'player-3', byAdmin: false },
    ])
  })

  it('records a sale after the pass that caused it, with the winner and price', () => {
    expect(auctionFrom([...table(2), bid('Dad', 5), pass('Mike')], LOTS).history).toEqual([
      { type: 'bid', lotId: 'east-14-15-16', playerId: 'player-1', amount: 5, byAdmin: false },
      { type: 'passed', lotId: 'east-14-15-16', playerId: 'player-2', byAdmin: false },
      { type: 'sold', lotId: 'east-14-15-16', playerId: 'player-1', price: 5 },
    ])
  })

  it('records a sale straight after a bid nobody can beat', () => {
    expect(auctionFrom([...table(2), bid('Dad', 100)], LOTS).history).toEqual([
      { type: 'bid', lotId: 'east-14-15-16', playerId: 'player-1', amount: 100, byAdmin: false },
      { type: 'sold', lotId: 'east-14-15-16', playerId: 'player-1', price: 100 },
    ])
  })

  it('carries on into the next lot, the oldest entry first', () => {
    const history = auctionFrom([...table(2), bid('Dad', 5), pass('Mike'), pass('Dad'), bid('Mike', 1)], LOTS).history

    expect(history.map((entry) => `${entry.type} ${entry.lotId}`)).toEqual([
      'bid east-14-15-16',
      'passed east-14-15-16',
      'sold east-14-15-16',
      'passed east-12-13',
      'bid east-12-13',
    ])
  })

  it('leaves out actions that were refused', () => {
    const history = auctionFrom([...table(3), bid('Mike', 3), bid('Dad', 0), pass('Sue'), bid('Dad', 5)], LOTS).history

    expect(history).toEqual([{ type: 'bid', lotId: 'east-14-15-16', playerId: 'player-1', amount: 5, byAdmin: false }])
  })

  it('is kept whole when the auction is complete', () => {
    const history = auctionFrom([...table(2), bid('Dad', 1), pass('Mike')], ['south-1']).history

    expect(history.map((entry) => entry.type)).toEqual(['bid', 'passed', 'sold'])
  })
})

describe('a bid or pass the admin entered for a player', () => {
  const dadsBid: Action = { type: 'bid', playerId: id('Dad'), amount: 5, byAdmin: true }
  const mikesPass: Action = { type: 'passed', playerId: id('Mike'), byAdmin: true }

  it('counts as that player’s', () => {
    expect(after([...table(3), dadsBid])).toMatchObject({ highBid: 'Dad $5', turn: 'Mike' })
    expect(after([...table(3), dadsBid, mikesPass])).toMatchObject({ turn: 'Sue', out: ['Mike'] })
  })

  it('is refused when it is not that player’s turn', () => {
    expect(judge(table(3), mikesPass, LOTS)).toEqual(refused("It is Dad's turn, not Mike's."))
  })

  it('is recorded in the history as entered by the admin', () => {
    expect(auctionFrom([...table(3), dadsBid, mikesPass], LOTS).history).toEqual([
      { type: 'bid', lotId: 'east-14-15-16', playerId: 'player-1', amount: 5, byAdmin: true },
      { type: 'passed', lotId: 'east-14-15-16', playerId: 'player-2', byAdmin: true },
    ])
  })
})
