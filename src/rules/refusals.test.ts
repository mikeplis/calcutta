import { describe, expect, it } from 'vitest'
import { after, allowed, bid, id, LOTS, pass, refused, table } from '../testing/table'
import { auctionFrom, judge, type Action } from './auction'

const lobby = table(3).slice(0, -1)
const dadHolds5 = [...table(3), bid('Dad', 5)]
const oneLot = ['south-1']
/** An auction of one lot, which Dad has bought. */
const complete = [...table(2), bid('Dad', 1), pass('Mike')]

describe('an action that is not allowed', () => {
  it('is a bid or pass before the auction has started', () => {
    expect(judge(lobby, bid('Dad', 1), LOTS)).toEqual(refused('The auction has not started yet.'))
    expect(judge(lobby, pass('Dad'), LOTS)).toEqual(refused('The auction has not started yet.'))
  })

  it('is a bid or pass in an auction that does not exist', () => {
    expect(judge([], bid('Dad', 1), LOTS)).toEqual(refused('This auction does not exist.'))
    expect(judge([], pass('Dad'), LOTS)).toEqual(refused('This auction does not exist.'))
  })

  it('is a bid or pass by a player who is not in the auction', () => {
    const stranger = 'player-99'

    expect(judge(table(3), { type: 'bid', playerId: stranger, amount: 1, byAdmin: false }, LOTS)).toEqual(
      refused('That player is not in this auction.'),
    )
    expect(judge(table(3), { type: 'passed', playerId: stranger, byAdmin: false }, LOTS)).toEqual(
      refused('That player is not in this auction.'),
    )
  })

  it('is a bid or pass by a player the admin removed in the lobby', () => {
    const withoutMike: Action[] = [...lobby, { type: 'removed', playerId: id('Mike') }, { type: 'started' }]

    expect(after([...withoutMike, pass('Dad')]).turn).toBe('Sue')
    expect(judge([...withoutMike, pass('Dad')], bid('Mike', 1), LOTS)).toEqual(
      refused('That player is not in this auction.'),
    )
  })

  it.each(['Mike', 'Sue'] as const)('is an opening bid or pass by %s when Dad has the right to open', (name) => {
    expect(judge(table(3), bid(name, 1), LOTS)).toEqual(refused(`It is Dad's turn, not ${name}'s.`))
    expect(judge(table(3), pass(name), LOTS)).toEqual(refused(`It is Dad's turn, not ${name}'s.`))
  })

  it('is a bid or pass out of turn once the lot has a bid', () => {
    expect(judge(dadHolds5, bid('Sue', 6), LOTS)).toEqual(refused("It is Mike's turn, not Sue's."))
    expect(judge(dadHolds5, pass('Sue'), LOTS)).toEqual(refused("It is Mike's turn, not Sue's."))
  })

  it('is the holder of the high bid bidding over themselves or passing', () => {
    expect(judge(dadHolds5, bid('Dad', 6), LOTS)).toEqual(refused("It is Mike's turn, not Dad's."))
    expect(judge(dadHolds5, pass('Dad'), LOTS)).toEqual(refused("It is Mike's turn, not Dad's."))
  })

  it('is the same pass sent twice', () => {
    expect(judge([...table(3), pass('Dad')], pass('Dad'), LOTS)).toEqual(refused("It is Mike's turn, not Dad's."))
  })

  it('is the same bid sent twice', () => {
    expect(judge(dadHolds5, bid('Dad', 5), LOTS)).toEqual(refused("It is Mike's turn, not Dad's."))
  })

  it('is a second bid from a player whose first has already taken their turn', () => {
    // Two devices are both Mike and both send a bid. The second arrives after the first.
    expect(judge([...dadHolds5, bid('Mike', 6)], bid('Mike', 6), LOTS)).toEqual(
      refused("It is Sue's turn, not Mike's."),
    )
  })

  it('is a bid or pass on a lot that has just sold', () => {
    const sold = [...dadHolds5, pass('Mike'), pass('Sue')]

    expect(judge(sold, pass('Sue'), LOTS)).toEqual(refused("It is Dad's turn, not Sue's."))
    expect(judge(sold, bid('Mike', 6), LOTS)).toEqual(refused("It is Dad's turn, not Mike's."))
  })

  it.each(['Dad', 'Mike'] as const)('is any bid or pass by %s once the auction is complete', (name) => {
    expect(after(complete, oneLot).stage).toBe('complete')
    expect(judge(complete, bid(name, 1), oneLot)).toEqual(refused('The auction is complete.'))
    expect(judge(complete, pass(name), oneLot)).toEqual(refused('The auction is complete.'))
  })

  it('is joining, adding or removing a player once the auction is complete', () => {
    const closed = refused('The auction has started. Nobody can join or leave now.')

    expect(judge(complete, { type: 'joined', name: 'Sue' }, oneLot)).toEqual(closed)
    expect(judge(complete, { type: 'added', name: 'Sue' }, oneLot)).toEqual(closed)
    expect(judge(complete, { type: 'removed', playerId: id('Mike') }, oneLot)).toEqual(closed)
  })

  it('is Start once the auction is complete', () => {
    expect(judge(complete, { type: 'started' }, oneLot)).toEqual(refused('The auction has already started.'))
  })

  it('is joining, adding, removing or Start while lots are being sold', () => {
    const closed = refused('The auction has started. Nobody can join or leave now.')

    expect(judge(dadHolds5, { type: 'joined', name: 'Bob' }, LOTS)).toEqual(closed)
    expect(judge(dadHolds5, { type: 'added', name: 'Bob' }, LOTS)).toEqual(closed)
    expect(judge(dadHolds5, { type: 'removed', playerId: id('Mike') }, LOTS)).toEqual(closed)
    expect(judge(dadHolds5, { type: 'started' }, LOTS)).toEqual(refused('The auction has already started.'))
  })

  it('is creating the auction again while lots are being sold', () => {
    expect(judge(dadHolds5, table(3)[0], LOTS)).toEqual(refused('This auction has already been created.'))
  })

  it('does not stop the auction carrying on from where it was', () => {
    const actions = [...dadHolds5, bid('Sue', 6), bid('Mike', 5), bid('Mike', 6), pass('Dad'), pass('Sue'), pass('Dad')]

    // Only Mike's $6, Sue's pass and Dad's second pass counted.
    expect(after(actions)).toMatchObject({
      lot: 'east-12-13',
      turn: 'Mike',
      sold: ['east-14-15-16 to Mike for $6'],
      balances: { Dad: 100, Mike: 94, Sue: 100 },
    })
  })

  it('is allowed once it is that player’s turn', () => {
    expect(judge(dadHolds5, bid('Sue', 7), LOTS).legal).toBe(false)
    expect(judge([...dadHolds5, bid('Mike', 6)], bid('Sue', 7), LOTS)).toEqual(allowed)
  })
})

describe('an action that is not allowed changes nothing when it is in the list', () => {
  describe('on a lot that has a bid', () => {
    it.each<[string, Action]>([
      ['a bid out of turn', bid('Sue', 6)],
      ['a pass out of turn', pass('Sue')],
      ['a bid by the holder of the high bid', bid('Dad', 50)],
      ['a pass by the holder of the high bid', pass('Dad')],
      ['a bid below the minimum', bid('Mike', 5)],
      ['a bid of nothing', bid('Mike', 0)],
      ['a bid that is not whole dollars', bid('Mike', 6.5)],
      ['a bid above the balance', bid('Mike', 101)],
      ['a bid by an unknown player', { type: 'bid', playerId: 'player-99', amount: 6, byAdmin: false }],
      ['a pass by an unknown player', { type: 'passed', playerId: 'player-99', byAdmin: false }],
      ['someone joining', { type: 'joined', name: 'Bob' }],
      ['the admin adding a player', { type: 'added', name: 'Bob' }],
      ['the admin removing a player', { type: 'removed', playerId: id('Mike') }],
      ['Start', { type: 'started' }],
    ])('%s', (_, illegal) => {
      expect(judge(dadHolds5, illegal, LOTS).legal).toBe(false)
      expect(auctionFrom([...dadHolds5, illegal], LOTS)).toEqual(auctionFrom(dadHolds5, LOTS))
    })
  })

  describe('during opening', () => {
    it.each<[string, Action]>([
      ['a bid out of turn', bid('Mike', 1)],
      ['a pass out of turn', pass('Sue')],
      ['a bid of nothing', bid('Dad', 0)],
      ['a bid above the balance', bid('Dad', 101)],
      ['a bid that is not whole dollars', bid('Dad', 2.5)],
    ])('%s', (_, illegal) => {
      expect(judge(table(3), illegal, LOTS).legal).toBe(false)
      expect(auctionFrom([...table(3), illegal], LOTS)).toEqual(auctionFrom(table(3), LOTS))
    })
  })

  describe('once the auction is complete', () => {
    it.each<[string, Action]>([
      ['a bid', bid('Mike', 2)],
      ['a pass', pass('Dad')],
      ['someone joining', { type: 'joined', name: 'Sue' }],
      ['Start', { type: 'started' }],
    ])('%s', (_, illegal) => {
      expect(judge(complete, illegal, oneLot).legal).toBe(false)
      expect(auctionFrom([...complete, illegal], oneLot)).toEqual(auctionFrom(complete, oneLot))
    })
  })

  it('in the lobby', () => {
    expect(auctionFrom([...lobby, bid('Dad', 1), pass('Dad')], LOTS)).toEqual(auctionFrom(lobby, LOTS))
  })
})
