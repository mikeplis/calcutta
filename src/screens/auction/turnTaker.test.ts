import { describe, expect, it } from 'vitest'
import { auctionFrom } from '../../rules/auction'
import { bid, LOTS, table } from '../../testing/table'
import { turnTakerOn, wordsFor } from './turnTaker'

// Dad, Mike and Sue, with Dad to open the first lot.
const atStart = auctionFrom(table(3), LOTS)
const [dad, mike, sue] = atStart.players
// Dad has bid, so it is Mike's turn.
const mikesTurn = auctionFrom([...table(3), bid('Dad', 5)], LOTS)

describe('which controls a device gets', () => {
  it('gives a player their own controls on their turn', () => {
    expect(turnTakerOn({ player: dad, isAdmin: false }, atStart)).toEqual({ player: dad, byAdmin: false })
  })

  it('gives a player no controls on another player’s turn', () => {
    expect(turnTakerOn({ player: mike, isAdmin: false }, atStart)).toBeNull()
    expect(turnTakerOn({ player: sue, isAdmin: false }, atStart)).toBeNull()
  })

  it('gives a spectator no controls', () => {
    expect(turnTakerOn({ player: null, isAdmin: false }, atStart)).toBeNull()
  })

  it('gives the admin controls for the player whose turn it is', () => {
    expect(turnTakerOn({ player: mike, isAdmin: true }, atStart)).toEqual({ player: dad, byAdmin: true })
  })

  it('gives an admin who is a player the same controls as any player on their own turn', () => {
    expect(turnTakerOn({ player: dad, isAdmin: true }, atStart)).toEqual({ player: dad, byAdmin: false })
  })

  it('follows the turn, so the admin acts as each player as it comes round', () => {
    expect(turnTakerOn({ player: dad, isAdmin: true }, mikesTurn)).toEqual({ player: mike, byAdmin: true })
    expect(turnTakerOn({ player: mike, isAdmin: true }, mikesTurn)).toEqual({ player: mike, byAdmin: false })
  })

  it('lets an admin who is not a player act as every player', () => {
    expect(turnTakerOn({ player: null, isAdmin: true }, atStart)).toEqual({ player: dad, byAdmin: true })
    expect(turnTakerOn({ player: null, isAdmin: true }, mikesTurn)).toEqual({ player: mike, byAdmin: true })
  })

  it('gives nobody controls when no lot is up', () => {
    const complete = auctionFrom([...table(2), bid('Dad', 100)], LOTS.slice(0, 1))

    expect(complete.stage).toBe('complete')
    expect(turnTakerOn({ player: dad, isAdmin: true }, complete)).toBeNull()
  })
})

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
