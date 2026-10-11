import { describe, expect, it } from 'vitest'
import { bid, pass, table } from '../testing/table'
import { auctionFrom, type Action } from './auction'
import { auctionOutcome } from './outcome'

const outcomeOf = (actions: Action[], lots: string[]) => auctionOutcome(auctionFrom(actions, lots), lots)

describe('the outcome of an auction of three lots between three players with $20 each', () => {
  const lots = ['east-14-15-16', 'east-12-13', 'east-11']
  const actions = [
    ...table(3, 20),
    // Dad opens, Mike takes the first lot for $4.
    ...[bid('Dad', 1), bid('Mike', 4), pass('Sue'), pass('Dad')],
    // Mike opens the second and Dad takes it for $7.
    ...[bid('Mike', 2), pass('Sue'), bid('Dad', 7), pass('Mike')],
    // Dad opens the third and Mike takes it for $9.
    ...[bid('Dad', 3), bid('Mike', 9), pass('Sue'), pass('Dad')],
  ]

  it('is complete', () => {
    expect(auctionFrom(actions, lots).stage).toBe('complete')
  })

  it('lists every lot in selling order with its owner and price', () => {
    expect(outcomeOf(actions, lots).lots).toEqual([
      { lotId: 'east-14-15-16', owner: { id: 'player-2', name: 'Mike' }, price: 4 },
      { lotId: 'east-12-13', owner: { id: 'player-1', name: 'Dad' }, price: 7 },
      { lotId: 'east-11', owner: { id: 'player-2', name: 'Mike' }, price: 9 },
    ])
  })

  it('gives each player in the rotation what they spent, how many lots they own and the balance they had left', () => {
    expect(outcomeOf(actions, lots).players).toEqual([
      { id: 'player-1', name: 'Dad', spent: 7, lots: 1, balanceLeft: 13 },
      { id: 'player-2', name: 'Mike', spent: 13, lots: 2, balanceLeft: 7 },
      { id: 'player-3', name: 'Sue', spent: 0, lots: 0, balanceLeft: 20 },
    ])
  })
})

describe('the outcome of an auction that ran out of money before it ran out of lots', () => {
  const lots = ['east-14-15-16', 'east-12-13', 'east-11', 'east-10']
  // Each player has $1. Dad's $1 cannot be beaten, then Mike's, then nobody can open.
  const actions = [...table(2, 1), bid('Dad', 1), bid('Mike', 1)]

  it('is complete', () => {
    expect(auctionFrom(actions, lots).stage).toBe('complete')
  })

  it('lists the lots nobody bought after the sold ones, with no owner and no price', () => {
    expect(outcomeOf(actions, lots).lots).toEqual([
      { lotId: 'east-14-15-16', owner: { id: 'player-1', name: 'Dad' }, price: 1 },
      { lotId: 'east-12-13', owner: { id: 'player-2', name: 'Mike' }, price: 1 },
      { lotId: 'east-11', owner: null, price: null },
      { lotId: 'east-10', owner: null, price: null },
    ])
  })

  it('counts only the lots that sold', () => {
    expect(outcomeOf(actions, lots).players).toEqual([
      { id: 'player-1', name: 'Dad', spent: 1, lots: 1, balanceLeft: 0 },
      { id: 'player-2', name: 'Mike', spent: 1, lots: 1, balanceLeft: 0 },
    ])
  })
})
