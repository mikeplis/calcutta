import { describe, expect, it } from 'vitest'
import { after, allowed, bid, LOTS, pass, refused, table } from '../testing/table'
import { judge } from './auction'

describe('turns once a lot has a bid', () => {
  it('go to the player after the holder of the high bid in the rotation', () => {
    expect(after([...table(3), bid('Dad', 5)])).toMatchObject({ highBid: 'Dad $5', turn: 'Mike' })
  })

  it('carry on round the rotation as each player bids', () => {
    expect(after([...table(3), bid('Dad', 5), bid('Mike', 6)])).toMatchObject({ highBid: 'Mike $6', turn: 'Sue' })
  })

  it('wrap from the last player back to the first', () => {
    expect(after([...table(3), bid('Dad', 5), bid('Mike', 6), bid('Sue', 7)])).toMatchObject({
      highBid: 'Sue $7',
      turn: 'Dad',
    })
  })

  it('start after the holder of the high bid when the opener passed and someone else opened', () => {
    expect(after([...table(3), pass('Dad'), bid('Mike', 2)]).turn).toBe('Sue')
  })

  it('start again from the first player when the last player in the rotation opens', () => {
    expect(after([...table(3), pass('Dad'), pass('Mike'), bid('Sue', 3)]).turn).toBe('Dad')
  })

  it('move on to the next player when someone passes', () => {
    expect(after([...table(3), bid('Dad', 5), pass('Mike')])).toMatchObject({ highBid: 'Dad $5', turn: 'Sue' })
  })

  it('miss out a player who has passed', () => {
    const actions = [...table(3), bid('Dad', 5), pass('Mike'), bid('Sue', 6), bid('Dad', 7)]

    expect(after(actions)).toMatchObject({ highBid: 'Dad $7', turn: 'Sue', out: ['Mike'] })
  })

  it('miss out every player who has passed', () => {
    const actions = [...table(5), bid('Dad', 5), pass('Mike'), pass('Sue'), bid('Bob', 6), pass('Ann'), bid('Dad', 7)]

    expect(after(actions)).toMatchObject({ highBid: 'Dad $7', turn: 'Bob', out: ['Mike', 'Sue', 'Ann'] })
  })

  it('never come to a player while they hold the high bid', () => {
    const actions = [...table(3), bid('Dad', 5), bid('Mike', 6), pass('Sue')]

    // Dad is next after Sue, and Mike holds the high bid.
    expect(after(actions).turn).toBe('Dad')
    expect(after([...actions, bid('Dad', 7)]).turn).toBe('Mike')
  })

  it('come back to a player who was outbid', () => {
    const actions = [...table(4), bid('Dad', 5), bid('Mike', 6), pass('Sue'), pass('Bob')]

    expect(after(actions)).toMatchObject({ highBid: 'Mike $6', turn: 'Dad' })
    expect(after([...actions, bid('Dad', 7)])).toMatchObject({ highBid: 'Dad $7', turn: 'Mike' })
  })

  it('go back and forth between two players', () => {
    const actions = [...table(2), bid('Dad', 1)]

    expect(after(actions).turn).toBe('Mike')
    expect(after([...actions, bid('Mike', 2)]).turn).toBe('Dad')
    expect(after([...actions, bid('Mike', 2), bid('Dad', 3)]).turn).toBe('Mike')
    expect(after([...actions, bid('Mike', 2), bid('Dad', 3), bid('Mike', 4)]).turn).toBe('Dad')
  })

  it('keep the same lot up', () => {
    expect(after([...table(3), bid('Dad', 5), bid('Mike', 6), pass('Sue')]).lot).toBe('east-14-15-16')
  })

  it('wait on the player whose turn it is, whatever anyone else sends', () => {
    // There is no clock: nothing but that player's bid or pass moves the turn on.
    const actions = [...table(3), bid('Dad', 5)]

    expect(after(actions).turn).toBe('Mike')
    expect(after([...actions, pass('Sue'), bid('Dad', 9), pass('Sue')]).turn).toBe('Mike')
  })
})

describe('the minimum bid', () => {
  it('is $1 more than the high bid', () => {
    expect(after([...table(3), bid('Dad', 5)]).minimumBid).toBe(6)
  })

  it('goes up with every bid', () => {
    expect(after([...table(3), bid('Dad', 5), bid('Mike', 6)]).minimumBid).toBe(7)
    expect(after([...table(3), bid('Dad', 5), bid('Mike', 6), bid('Sue', 40)]).minimumBid).toBe(41)
  })

  it('stays where it is when a player passes', () => {
    expect(after([...table(3), bid('Dad', 5), pass('Mike')]).minimumBid).toBe(6)
  })

  it('goes back to $1 for the next lot', () => {
    expect(after([...table(3), bid('Dad', 5), pass('Mike'), pass('Sue')]).minimumBid).toBe(1)
  })
})

describe('a bid on a lot that has a bid', () => {
  const dadHolds5 = [...table(3), bid('Dad', 5)]

  it.each([6, 7, 10, 50, 99, 100])('may be any whole-dollar amount from the minimum up to the balance ($%i)', (amount) => {
    expect(judge(dadHolds5, bid('Mike', amount), LOTS)).toEqual(allowed)
  })

  it('becomes the high bid', () => {
    expect(after([...dadHolds5, bid('Mike', 6)]).highBid).toBe('Mike $6')
  })

  it('may jump the price well past the minimum', () => {
    expect(after([...dadHolds5, bid('Mike', 60)])).toMatchObject({ highBid: 'Mike $60', minimumBid: 61, turn: 'Sue' })
  })

  it.each([5, 4, 1, 0, -3])('is refused when it is below the minimum ($%i)', (amount) => {
    expect(judge(dadHolds5, bid('Mike', amount), LOTS)).toEqual(refused('The minimum bid is $6.'))
  })

  it.each([6.5, 6.01, 99.99, Number.NaN, Number.POSITIVE_INFINITY])(
    'is refused when it is not a whole number of dollars (%d)',
    (amount) => {
      expect(judge(dadHolds5, bid('Mike', amount), LOTS)).toEqual(refused('A bid must be a whole number of dollars.'))
    },
  )

  it.each([101, 150, 1000])('is refused when it is more than the bidder’s balance ($%i)', (amount) => {
    expect(judge(dadHolds5, bid('Mike', amount), LOTS)).toEqual(refused('Mike has only $100 to bid with.'))
  })

  it('is measured against the balance the bidder has left, not the starting balance', () => {
    // Dad pays $15 of his $20 for the first lot.
    const dadHas5 = [...table(3, 20), bid('Dad', 15), pass('Mike'), pass('Sue')]

    expect(after(dadHas5)).toMatchObject({ turn: 'Dad', balances: { Dad: 5 } })
    expect(judge(dadHas5, bid('Dad', 6), LOTS)).toEqual(refused('Dad has only $5 to bid with.'))
    expect(judge(dadHas5, bid('Dad', 5), LOTS)).toEqual(allowed)
  })

  it('takes nothing from the bidder’s balance until the lot sells', () => {
    expect(after([...dadHolds5, bid('Mike', 60)]).balances).toEqual({ Dad: 100, Mike: 100, Sue: 100 })
  })

  it('does not put anyone out', () => {
    expect(after([...dadHolds5, bid('Mike', 6)]).out).toEqual([])
  })
})

describe('a pass on a lot that has a bid', () => {
  it('puts the player out for the rest of the lot', () => {
    expect(after([...table(3), bid('Dad', 5), pass('Mike')]).out).toEqual(['Mike'])
  })

  it('keeps them out as the bidding carries on', () => {
    const actions = [...table(4), bid('Dad', 5), pass('Mike'), bid('Sue', 6), bid('Bob', 7), bid('Dad', 8)]

    expect(after(actions)).toMatchObject({ turn: 'Sue', out: ['Mike'] })
  })

  it('means they cannot bid on that lot again', () => {
    const actions = [...table(3), bid('Dad', 5), pass('Mike'), bid('Sue', 6), bid('Dad', 7)]

    expect(judge(actions, bid('Mike', 8), LOTS)).toEqual(refused("It is Sue's turn, not Mike's."))
  })

  it('lists the players who are out in rotation order, whatever order they passed in', () => {
    // Sue passes before Dad does, and Dad comes first in the rotation.
    const actions = [...table(4), pass('Dad'), bid('Mike', 5), pass('Sue'), bid('Bob', 6), pass('Dad')]

    expect(after(actions)).toMatchObject({ highBid: 'Bob $6', turn: 'Mike', out: ['Dad', 'Sue'] })
  })

  it('leaves the high bid and every balance as they were', () => {
    expect(after([...table(3), bid('Dad', 5), pass('Mike')])).toMatchObject({
      highBid: 'Dad $5',
      balances: { Dad: 100, Mike: 100, Sue: 100 },
    })
  })

  it('lasts for that lot only', () => {
    const nextLot = [...table(3), bid('Dad', 5), pass('Mike'), pass('Sue')]

    expect(after(nextLot)).toMatchObject({ lot: 'east-12-13', out: [] })
    expect(judge([...nextLot, pass('Dad')], bid('Mike', 1), LOTS)).toEqual(allowed)
    expect(judge([...nextLot, bid('Dad', 1)], bid('Mike', 2), LOTS)).toEqual(allowed)
  })

  it('may be made by a player who bid earlier on the lot', () => {
    const actions = [...table(3), bid('Dad', 5), bid('Mike', 6), bid('Sue', 7)]

    expect(judge(actions, pass('Dad'), LOTS)).toEqual(allowed)
    expect(after([...actions, pass('Dad')])).toMatchObject({ highBid: 'Sue $7', turn: 'Mike', out: ['Dad'] })
  })
})

describe('a player who cannot afford the minimum bid', () => {
  // Three players with $10 each. Dad pays $8 for the first lot, so he has $2
  // and opens the second.
  const dadHas2 = [...table(3, 10), bid('Dad', 8), pass('Mike'), pass('Sue')]

  it('is skipped when the turn would come to them', () => {
    // Sue's bid makes the minimum $4, and Dad is next in the rotation.
    expect(after([...dadHas2, pass('Dad'), bid('Mike', 2), bid('Sue', 3)])).toMatchObject({
      highBid: 'Sue $3',
      turn: 'Mike',
    })
  })

  it('is out for the rest of the lot, as if they had passed', () => {
    expect(after([...dadHas2, pass('Dad'), bid('Mike', 2)])).toMatchObject({ turn: 'Sue', out: ['Dad'] })
  })

  it('is out from the moment a bid goes past what they have', () => {
    expect(after([...dadHas2, bid('Dad', 1)]).out).toEqual([])
    expect(after([...dadHas2, bid('Dad', 1), bid('Mike', 2)])).toMatchObject({
      minimumBid: 3,
      turn: 'Sue',
      out: ['Dad'],
    })
  })

  it('cannot bid or pass on the lot', () => {
    const actions = [...dadHas2, pass('Dad'), bid('Mike', 2)]

    expect(judge(actions, bid('Dad', 3), LOTS)).toEqual(refused("It is Sue's turn, not Dad's."))
    expect(judge(actions, pass('Dad'), LOTS)).toEqual(refused("It is Sue's turn, not Dad's."))
  })

  it('is not skipped when they have exactly the minimum bid', () => {
    const actions = [...dadHas2, pass('Dad'), bid('Mike', 1), pass('Sue')]

    expect(after(actions)).toMatchObject({ minimumBid: 2, turn: 'Dad', out: ['Sue'] })
    expect(judge(actions, bid('Dad', 2), LOTS)).toEqual(allowed)
  })

  it('lets the lot sell without waiting for them', () => {
    // Mike holds $2. Sue passes, and Dad cannot afford $3.
    expect(after([...dadHas2, pass('Dad'), bid('Mike', 2), pass('Sue')])).toMatchObject({
      lot: 'east-11',
      sold: ['east-14-15-16 to Dad for $8', 'east-12-13 to Mike for $2'],
    })
  })

  it('is back in for the next lot if they can afford its minimum', () => {
    const nextLot = [...dadHas2, pass('Dad'), bid('Mike', 2), pass('Sue')]

    expect(after(nextLot)).toMatchObject({ lot: 'east-11', turn: 'Mike', out: [] })
    expect(judge([...nextLot, pass('Mike'), pass('Sue')], bid('Dad', 2), LOTS)).toEqual(allowed)
  })

  it('is not out while they hold the high bid, even with nothing left to bid with', () => {
    // Dad bids the whole $2 he has.
    expect(after([...dadHas2, bid('Dad', 2)])).toMatchObject({ highBid: 'Dad $2', turn: 'Mike', out: [] })
  })

  it('is out once someone outbids the bid that took all they had', () => {
    expect(after([...dadHas2, bid('Dad', 2), bid('Mike', 3)])).toMatchObject({ turn: 'Sue', out: ['Dad'] })
  })
})
