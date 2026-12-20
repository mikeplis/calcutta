import { describe, expect, it } from 'vitest'
import { auctionFrom } from '../../rules/auction'
import { bid, LOTS, table } from '../../testing/table'
import { wordsFor } from './controlWords'

// Dad, Mike and Sue, with Dad to open the first lot.
const atStart = auctionFrom(table(3), LOTS)
const [dad, mike] = atStart.players
// Dad has bid, so it is Mike's turn.
const mikesTurn = auctionFrom([...table(3), bid('Dad', 5)], LOTS)

describe('the wording of the controls', () => {
  it('speaks to the player on their own turn', () => {
    expect(wordsFor({ player: dad, byAdmin: false }, atStart.bidding!)).toEqual({
      title: 'Your turn to open',
      notice: null,
      amount: 'Your bid · minimum $1 · balance $100',
      bid: 'Open',
      bidding: 'Bidding…',
      pass: 'Pass',
      passing: 'Passing…',
    })
    expect(wordsFor({ player: mike, byAdmin: false }, mikesTurn.bidding!)).toMatchObject({
      title: 'Your turn',
      amount: 'Your bid · minimum $6 · balance $100',
      bid: 'Bid',
      pass: 'Pass',
    })
  })

  it('names the player on every control the admin gets for them', () => {
    expect(wordsFor({ player: mike, byAdmin: true }, mikesTurn.bidding!)).toEqual({
      title: 'Acting as Mike',
      notice: 'It is Mike’s turn, not yours. As the admin you can take it for them.',
      amount: 'Mike’s bid · minimum $6 · balance $100',
      bid: 'Bid for Mike',
      bidding: 'Bidding for Mike…',
      pass: 'Pass for Mike',
      passing: 'Passing for Mike…',
    })
  })

  it('says open when the admin opens a lot for a player', () => {
    expect(wordsFor({ player: dad, byAdmin: true }, atStart.bidding!)).toMatchObject({
      title: 'Acting as Dad',
      bid: 'Open for Dad',
      pass: 'Pass for Dad',
    })
  })

  it('never gives the admin’s controls for a player the same words as a player’s own', () => {
    const own = wordsFor({ player: mike, byAdmin: false }, mikesTurn.bidding!)
    const forThem = wordsFor({ player: mike, byAdmin: true }, mikesTurn.bidding!)

    for (const key of ['title', 'amount', 'bid', 'pass'] as const) expect(forThem[key]).not.toBe(own[key])
  })
})
