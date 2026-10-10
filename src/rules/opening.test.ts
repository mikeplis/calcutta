import { describe, expect, it } from 'vitest'
import { after, allowed, bid, LOTS, pass, refused, table } from '../testing/table'
import { auctionFrom, judge } from './auction'

describe('the first lot', () => {
  it('comes up as soon as the auction starts, with no bid on it', () => {
    expect(after(table(3))).toMatchObject({ stage: 'bidding', lot: 'east-14-15-16', highBid: null })
  })

  it('gives the first player in the rotation first right to open', () => {
    expect(after(table(3)).turn).toBe('Dad')
  })

  it.each([2, 3, 4, 5])('gives the first player first right to open however many players there are (%i)', (players) => {
    expect(after(table(players)).turn).toBe('Dad')
  })

  it('has a minimum bid of $1', () => {
    expect(after(table(3)).minimumBid).toBe(1)
  })

  it('has nobody out', () => {
    expect(after(table(3)).out).toEqual([])
  })

  it('leaves every balance at the starting balance and nothing sold', () => {
    expect(after(table(3))).toMatchObject({
      balances: { Dad: 100, Mike: 100, Sue: 100 },
      owned: { Dad: [], Mike: [], Sue: [] },
      sold: [],
    })
  })

  it('is not up while the auction is in the lobby', () => {
    expect(auctionFrom(table(3).slice(0, -1), LOTS).bidding).toBeNull()
  })

  it('is the first of the lots the auction was given', () => {
    expect(after(table(2), ['west-1', 'west-2']).lot).toBe('west-1')
  })
})

describe('starting an auction with no lots', () => {
  it('is refused', () => {
    expect(judge(table(2).slice(0, -1), { type: 'started' }, [])).toEqual(
      refused('There are no lots to sell, so the auction cannot start.'),
    )
  })

  it('leaves the auction in the lobby', () => {
    expect(auctionFrom(table(2), []).stage).toBe('lobby')
  })
})

describe('opening a lot', () => {
  it('lets the player with the right to open bid $1', () => {
    expect(judge(table(3), bid('Dad', 1), LOTS)).toEqual(allowed)
    expect(after([...table(3), bid('Dad', 1)])).toMatchObject({ lot: 'east-14-15-16', highBid: 'Dad $1' })
  })

  it.each([1, 2, 5, 37, 99, 100])('lets them open with any whole-dollar amount up to their balance ($%i)', (amount) => {
    expect(judge(table(3), bid('Dad', amount), LOTS)).toEqual(allowed)
  })

  it('lets them pass instead', () => {
    expect(judge(table(3), pass('Dad'), LOTS)).toEqual(allowed)
  })

  it('moves the right to open to the next player in the rotation when they pass', () => {
    expect(after([...table(3), pass('Dad')])).toMatchObject({ lot: 'east-14-15-16', highBid: null, turn: 'Mike' })
  })

  it('moves it on again with each pass', () => {
    expect(after([...table(3), pass('Dad'), pass('Mike')]).turn).toBe('Sue')
  })

  it('wraps from the last player in the rotation back to the first', () => {
    expect(after([...table(3), pass('Dad'), pass('Mike'), pass('Sue')])).toMatchObject({
      lot: 'east-14-15-16',
      highBid: null,
      turn: 'Dad',
    })
  })

  it('keeps going round until someone bids', () => {
    const twiceRound = [pass('Dad'), pass('Mike'), pass('Sue'), pass('Dad'), pass('Mike'), pass('Sue')]

    expect(after([...table(3), ...twiceRound])).toMatchObject({ lot: 'east-14-15-16', highBid: null, turn: 'Dad' })
    expect(after([...table(3), ...twiceRound, pass('Dad')]).turn).toBe('Mike')
    expect(after([...table(3), ...twiceRound, pass('Dad'), bid('Mike', 3)]).highBid).toBe('Mike $3')
  })

  it('never sells or skips the lot, however many times it goes round', () => {
    const tenTimesRound = Array.from({ length: 10 }, () => [pass('Dad'), pass('Mike')]).flat()

    expect(after([...table(2), ...tenTimesRound])).toMatchObject({
      stage: 'bidding',
      lot: 'east-14-15-16',
      turn: 'Dad',
      sold: [],
    })
  })

  it('does not put a player out when they pass', () => {
    expect(after([...table(3), pass('Dad')]).out).toEqual([])
    expect(after([...table(3), pass('Dad'), pass('Mike')]).out).toEqual([])
  })

  it('keeps the minimum bid at $1 while players pass', () => {
    expect(after([...table(3), pass('Dad'), pass('Mike')]).minimumBid).toBe(1)
  })

  it('changes no balance when a player passes', () => {
    expect(after([...table(3), pass('Dad')]).balances).toEqual({ Dad: 100, Mike: 100, Sue: 100 })
  })

  it('lets the next player open after the first passes', () => {
    expect(after([...table(3), pass('Dad'), bid('Mike', 2)])).toMatchObject({ highBid: 'Mike $2', turn: 'Sue' })
  })

  it('lets a player who passed during opening open the lot when it comes round again', () => {
    const actions = [...table(2), pass('Dad'), pass('Mike')]

    expect(judge(actions, bid('Dad', 4), LOTS)).toEqual(allowed)
    expect(after([...actions, bid('Dad', 4)]).highBid).toBe('Dad $4')
  })

  it('lets a player who passed during opening bid later on the same lot', () => {
    const actions = [...table(3), pass('Dad'), bid('Mike', 5), pass('Sue')]

    expect(after(actions)).toMatchObject({ turn: 'Dad', out: ['Sue'] })
    expect(judge(actions, bid('Dad', 6), LOTS)).toEqual(allowed)
    expect(after([...actions, bid('Dad', 6)]).highBid).toBe('Dad $6')
  })
})

describe('an opening bid', () => {
  it.each([0, -1, -100])('is refused when it is less than $1 ($%i)', (amount) => {
    expect(judge(table(3), bid('Dad', amount), LOTS)).toEqual(refused('The minimum bid is $1.'))
  })

  it.each([0.5, 1.5, Number.NaN])('is refused when it is not a whole number of dollars (%d)', (amount) => {
    expect(judge(table(3), bid('Dad', amount), LOTS)).toEqual(refused('A bid must be a whole number of dollars.'))
  })

  it.each([101, 500])('is refused when it is more than the opener’s balance ($%i)', (amount) => {
    expect(judge(table(3), bid('Dad', amount), LOTS)).toEqual(refused('Dad has only $100 to bid with.'))
  })

  it('may be the opener’s whole balance', () => {
    expect(judge(table(3), bid('Dad', 100), LOTS)).toEqual(allowed)
  })
})

describe('the right to open the next lot', () => {
  it('goes to the winner of the previous lot', () => {
    const sueWins = [...table(3), bid('Dad', 5), bid('Mike', 6), bid('Sue', 7), pass('Dad'), pass('Mike')]

    expect(after(sueWins)).toMatchObject({ lot: 'east-12-13', highBid: null, turn: 'Sue' })
  })

  it('goes to the winner even when they were not the opener or first in the rotation', () => {
    const mikeWins = [...table(3), pass('Dad'), bid('Mike', 2), pass('Sue'), pass('Dad')]

    expect(after(mikeWins).turn).toBe('Mike')
  })

  it('goes to the same player again when they win twice running', () => {
    const actions = [...table(3), bid('Dad', 5), pass('Mike'), pass('Sue'), bid('Dad', 5), pass('Mike'), pass('Sue')]

    expect(after(actions)).toMatchObject({ lot: 'east-11', turn: 'Dad' })
  })

  it('follows each lot’s winner, not the first lot’s', () => {
    const actions = [
      ...table(3),
      ...[bid('Dad', 5), pass('Mike'), pass('Sue')],
      ...[pass('Dad'), bid('Mike', 3), pass('Sue'), pass('Dad')],
    ]

    expect(after(actions)).toMatchObject({ lot: 'east-11', turn: 'Mike' })
  })

  it('moves on round the rotation from the winner when they pass', () => {
    const sueWins = [...table(3), bid('Dad', 5), bid('Mike', 6), bid('Sue', 7), pass('Dad'), pass('Mike')]

    expect(after([...sueWins, pass('Sue')]).turn).toBe('Dad')
    expect(after([...sueWins, pass('Sue'), pass('Dad')]).turn).toBe('Mike')
  })

  it('stays with a winner who has as little as $1 left', () => {
    const dadHas1 = [...table(3, 10), bid('Dad', 9), pass('Mike'), pass('Sue')]

    expect(after(dadHas1)).toMatchObject({ turn: 'Dad', balances: { Dad: 1 }, out: [] })
    expect(judge(dadHas1, bid('Dad', 1), LOTS)).toEqual(allowed)
  })

  it('moves to the next player in the rotation when the winner has no money left', () => {
    expect(after([...table(3, 10), bid('Dad', 10)])).toMatchObject({ lot: 'east-12-13', turn: 'Mike' })
  })

  it('wraps round the rotation when the winner with no money is last in it', () => {
    expect(after([...table(3, 10), pass('Dad'), pass('Mike'), bid('Sue', 10)])).toMatchObject({
      lot: 'east-12-13',
      turn: 'Dad',
      balances: { Sue: 0 },
    })
  })

  it('passes over every player with no money until it finds one who has some', () => {
    // Dad then Mike each spend everything, so the third lot is Sue's to open.
    expect(after([...table(4, 10), bid('Dad', 10), bid('Mike', 10)])).toMatchObject({
      lot: 'east-11',
      turn: 'Sue',
      out: ['Dad', 'Mike'],
      balances: { Dad: 0, Mike: 0, Sue: 10, Bob: 10 },
    })
  })

  it('passes over players with no money on both sides of the wrap', () => {
    // Dad spends everything, then Sue does. After Sue comes Dad, who has nothing, then Mike.
    expect(after([...table(3, 10), bid('Dad', 10), pass('Mike'), bid('Sue', 10)])).toMatchObject({
      lot: 'east-11',
      turn: 'Mike',
      balances: { Dad: 0, Mike: 10, Sue: 0 },
    })
  })
})

describe('a player with no money', () => {
  // Dad's opening bid of everything he has cannot be beaten, so he owns the
  // first lot and has $0.
  const dadHasNothing = [...table(3, 10), bid('Dad', 10)]

  it('is left out of opening', () => {
    expect(after(dadHasNothing)).toMatchObject({ lot: 'east-12-13', turn: 'Mike', out: ['Dad'] })
    expect(after([...dadHasNothing, pass('Mike')]).turn).toBe('Sue')
    expect(after([...dadHasNothing, pass('Mike'), pass('Sue')]).turn).toBe('Mike')
  })

  it('is left out however many times opening goes round', () => {
    const actions = [...dadHasNothing, pass('Mike'), pass('Sue'), pass('Mike'), pass('Sue'), pass('Mike')]

    expect(after(actions)).toMatchObject({ lot: 'east-12-13', highBid: null, turn: 'Sue' })
  })

  it('cannot open or pass', () => {
    expect(judge(dadHasNothing, bid('Dad', 1), LOTS)).toEqual(refused("It is Mike's turn, not Dad's."))
    expect(judge(dadHasNothing, pass('Dad'), LOTS)).toEqual(refused("It is Mike's turn, not Dad's."))
  })

  it('is skipped once the lot has a bid', () => {
    expect(after([...dadHasNothing, pass('Mike'), bid('Sue', 1)])).toMatchObject({ turn: 'Mike', out: ['Dad'] })
  })

  it('does not hold up a sale', () => {
    expect(after([...dadHasNothing, bid('Mike', 1), pass('Sue')])).toMatchObject({
      lot: 'east-11',
      sold: ['east-14-15-16 to Dad for $10', 'east-12-13 to Mike for $1'],
    })
  })
})
