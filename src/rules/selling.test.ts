import { describe, expect, it } from 'vitest'
import { after, bid, pass, table } from '../testing/table'

describe('selling a lot', () => {
  it('happens as soon as everyone but the holder of the high bid has passed', () => {
    expect(after([...table(3), bid('Dad', 5), pass('Mike'), pass('Sue')]).sold).toEqual([
      'east-14-15-16 to Dad for $5',
    ])
  })

  it('does not happen while one other player is still in', () => {
    expect(after([...table(3), bid('Dad', 5), pass('Mike')])).toMatchObject({ lot: 'east-14-15-16', sold: [] })
  })

  it('happens between two players as soon as the other passes', () => {
    expect(after([...table(2), bid('Dad', 1), pass('Mike')]).sold).toEqual(['east-14-15-16 to Dad for $1'])
  })

  it('goes to whoever holds the high bid, not to whoever opened', () => {
    const actions = [...table(3), bid('Dad', 5), bid('Mike', 6), bid('Sue', 7), pass('Dad'), pass('Mike')]

    expect(after(actions).sold).toEqual(['east-14-15-16 to Sue for $7'])
  })

  it('is at the high bid', () => {
    const actions = [...table(3), bid('Dad', 5), bid('Mike', 30), pass('Sue'), pass('Dad')]

    expect(after(actions).sold).toEqual(['east-14-15-16 to Mike for $30'])
  })

  it('takes the price off the winner’s balance', () => {
    expect(after([...table(3), bid('Dad', 5), pass('Mike'), pass('Sue')]).balances.Dad).toBe(95)
  })

  it('leaves every other balance alone, including players who bid and lost', () => {
    const actions = [...table(3), bid('Dad', 5), bid('Mike', 6), bid('Sue', 7), pass('Dad'), pass('Mike')]

    expect(after(actions).balances).toEqual({ Dad: 100, Mike: 100, Sue: 93 })
  })

  it('makes the lot the winner’s, with the price they paid', () => {
    expect(after([...table(3), bid('Dad', 5), pass('Mike'), pass('Sue')]).owned).toEqual({
      Dad: ['east-14-15-16 $5'],
      Mike: [],
      Sue: [],
    })
  })

  it('brings up the next lot at once, with no bid on it and nobody out', () => {
    expect(after([...table(3), bid('Dad', 5), pass('Mike'), pass('Sue')])).toMatchObject({
      stage: 'bidding',
      lot: 'east-12-13',
      highBid: null,
      minimumBid: 1,
      out: [],
    })
  })

  it('happens on the spot when the opening bid is more than anyone else can beat', () => {
    expect(after([...table(3), bid('Dad', 100)])).toMatchObject({
      lot: 'east-12-13',
      sold: ['east-14-15-16 to Dad for $100'],
      balances: { Dad: 0, Mike: 100, Sue: 100 },
    })
  })

  it('does not happen on the spot when one other player could still beat the opening bid', () => {
    expect(after([...table(3), bid('Dad', 99)])).toMatchObject({
      lot: 'east-14-15-16',
      highBid: 'Dad $99',
      turn: 'Mike',
      minimumBid: 100,
      sold: [],
    })
  })

  it('happens on the spot when a later bid is more than anyone else can beat', () => {
    expect(after([...table(3), bid('Dad', 5), bid('Mike', 100)]).sold).toEqual(['east-14-15-16 to Mike for $100'])
    expect(after([...table(3), bid('Dad', 99), bid('Mike', 100)]).sold).toEqual(['east-14-15-16 to Mike for $100'])
  })

  it('happens when the only player who could beat the bid passes', () => {
    // Dad has $2 after the first lot. Mike bids past that, then Sue passes.
    const actions = [...table(3, 10), bid('Dad', 8), pass('Mike'), pass('Sue'), bid('Dad', 1), bid('Mike', 2), pass('Sue')]

    expect(after(actions).sold).toEqual(['east-14-15-16 to Dad for $8', 'east-12-13 to Mike for $2'])
  })

  it('happens on the spot when nobody still in can afford the minimum', () => {
    // Dad has $2. Mike opens at $10, which neither Dad nor Sue, who has $10, can beat.
    const actions = [...table(3, 10), bid('Dad', 8), pass('Mike'), pass('Sue'), pass('Dad'), bid('Mike', 10)]

    expect(after(actions)).toMatchObject({
      lot: 'east-11',
      sold: ['east-14-15-16 to Dad for $8', 'east-12-13 to Mike for $10'],
      balances: { Dad: 2, Mike: 0, Sue: 10 },
    })
  })

  it('happens on the spot for a $1 opening bid when nobody else has more than $1', () => {
    expect(after([...table(2, 1), bid('Dad', 1)])).toMatchObject({
      lot: 'east-12-13',
      sold: ['east-14-15-16 to Dad for $1'],
      balances: { Dad: 0, Mike: 1 },
    })
  })

  it('keeps earlier lots with their owners and prices as more lots sell', () => {
    const actions = [
      ...table(3),
      ...[bid('Dad', 5), pass('Mike'), pass('Sue')],
      ...[bid('Dad', 7), bid('Mike', 8), pass('Sue'), pass('Dad')],
    ]

    expect(after(actions)).toMatchObject({
      sold: ['east-14-15-16 to Dad for $5', 'east-12-13 to Mike for $8'],
      owned: { Dad: ['east-14-15-16 $5'], Mike: ['east-12-13 $8'], Sue: [] },
      balances: { Dad: 95, Mike: 92, Sue: 100 },
    })
  })

  it('lists a player’s lots in the order they won them', () => {
    const actions = [...table(2), bid('Dad', 5), pass('Mike'), bid('Dad', 3), pass('Mike')]

    expect(after(actions)).toMatchObject({
      owned: { Dad: ['east-14-15-16 $5', 'east-12-13 $3'], Mike: [] },
      balances: { Dad: 92, Mike: 100 },
    })
  })
})

describe('the end of the auction', () => {
  const twoSold = [...table(2), bid('Dad', 5), pass('Mike'), bid('Dad', 6), pass('Mike')]

  it('comes when the last lot sells', () => {
    expect(after([...twoSold, bid('Dad', 7), pass('Mike')])).toMatchObject({
      stage: 'complete',
      sold: ['east-14-15-16 to Dad for $5', 'east-12-13 to Dad for $6', 'east-11 to Dad for $7'],
    })
  })

  it('has not come while the last lot is waiting to be opened', () => {
    expect(after(twoSold)).toMatchObject({ stage: 'bidding', lot: 'east-11', highBid: null })
    expect(after([...twoSold, pass('Dad'), pass('Mike')]).stage).toBe('bidding')
  })

  it('has not come while the last lot has a bid and someone is still in', () => {
    expect(after([...twoSold, bid('Dad', 7)])).toMatchObject({ stage: 'bidding', lot: 'east-11', highBid: 'Dad $7' })
  })

  it('leaves no lot up, no high bid and nobody’s turn', () => {
    expect(after([...twoSold, bid('Dad', 7), pass('Mike')])).toMatchObject({
      lot: null,
      highBid: null,
      turn: null,
      minimumBid: null,
    })
  })

  it('keeps every balance and every player’s lots as they stood at the last sale', () => {
    expect(after([...twoSold, pass('Dad'), bid('Mike', 40), pass('Dad')])).toMatchObject({
      stage: 'complete',
      balances: { Dad: 89, Mike: 60 },
      owned: { Dad: ['east-14-15-16 $5', 'east-12-13 $6'], Mike: ['east-11 $40'] },
    })
  })

  it('comes on the spot when the last lot’s bid cannot be beaten', () => {
    expect(after([...twoSold, bid('Dad', 89)]).stage).toBe('bidding')
    expect(after([...twoSold, pass('Dad'), bid('Mike', 100)]).stage).toBe('complete')
  })

  it('comes after one sale when the auction has one lot', () => {
    expect(after([...table(2), bid('Dad', 1), pass('Mike')], ['south-1'])).toMatchObject({
      stage: 'complete',
      sold: ['south-1 to Dad for $1'],
    })
  })

  it('comes only after every lot the auction was given has sold, in order', () => {
    const lots = ['a', 'b', 'c', 'd', 'e', 'f']
    const everyLotToDadFor1 = lots.flatMap(() => [bid('Dad', 1), pass('Mike')])

    expect(after([...table(2), ...everyLotToDadFor1.slice(0, -1)], lots).stage).toBe('bidding')
    expect(after([...table(2), ...everyLotToDadFor1], lots)).toMatchObject({
      stage: 'complete',
      sold: ['a to Dad for $1', 'b to Dad for $1', 'c to Dad for $1', 'd to Dad for $1', 'e to Dad for $1', 'f to Dad for $1'],
      balances: { Dad: 94, Mike: 100 },
    })
  })

  it('also comes if nobody has a dollar left to open the next lot with', () => {
    // Two players with $1 each can buy one lot apiece. The third could never be opened.
    expect(after([...table(2, 1), bid('Dad', 1), bid('Mike', 1)])).toMatchObject({
      stage: 'complete',
      lot: null,
      sold: ['east-14-15-16 to Dad for $1', 'east-12-13 to Mike for $1'],
      balances: { Dad: 0, Mike: 0 },
    })
  })
})
