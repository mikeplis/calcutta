import { describe, expect, it } from 'vitest'
import { auctionFrom, type Action } from '../../rules/auction'
import { bid, LOTS, pass, table } from '../../testing/table'
import { playerStatuses } from './playerStatus'

/** Each player's status on the current lot after `actions`, by name. */
function statusesAfter(actions: readonly Action[]) {
  const auction = auctionFrom(actions, LOTS)
  if (auction.bidding === null) throw new Error('No lot is up.')
  const all = playerStatuses(auction.players, auction.bidding)
  return Object.fromEntries(auction.players.map((player) => [player.name, all.get(player.id)]))
}

describe("each player's status on the current lot", () => {
  it('gives the turn to the opener and leaves everyone else in', () => {
    expect(statusesAfter(table(3))).toEqual({ Dad: 'turn', Mike: 'in', Sue: 'in' })
  })

  it('does not count a pass during opening as passing', () => {
    expect(statusesAfter([...table(3), pass('Dad')])).toEqual({ Dad: 'in', Mike: 'turn', Sue: 'in' })
  })

  it('marks the player who holds the high bid', () => {
    expect(statusesAfter([...table(3), bid('Dad', 5)])).toEqual({ Dad: 'highBid', Mike: 'turn', Sue: 'in' })
  })

  it('marks a player who passed after the first bid', () => {
    expect(statusesAfter([...table(3), bid('Dad', 5), pass('Mike')])).toEqual({
      Dad: 'highBid',
      Mike: 'passed',
      Sue: 'turn',
    })
  })

  it('tells a player who cannot afford the minimum bid from one who passed', () => {
    // Dad spends $95 on the first lot, so he has $5 when Mike bids $10 on the second.
    const actions = [...table(3), bid('Dad', 95), pass('Mike'), pass('Sue'), pass('Dad'), bid('Mike', 10)]

    expect(statusesAfter(actions)).toEqual({ Dad: 'cannotBid', Mike: 'highBid', Sue: 'turn' })
  })

  it('marks a player with no money as unable to bid during opening', () => {
    const actions = [...table(3), bid('Dad', 100)]

    expect(statusesAfter(actions)).toEqual({ Dad: 'cannotBid', Mike: 'turn', Sue: 'in' })
  })
})
