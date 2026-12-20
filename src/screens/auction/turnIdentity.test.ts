import { describe, expect, it } from 'vitest'
import { auctionFrom, type Action } from '../../rules/auction'
import { bid, id, LOTS, pass, table } from '../../testing/table'
import { turnIdentity } from './turnIdentity'

const turnAfter = (actions: Action[], lots = LOTS) => turnIdentity(auctionFrom(actions, lots))
const undo: Action = { type: 'undone' }

const onlyMikeCanOpen = [...table(2, 10), bid('Dad', 10)]

describe('which turn it is', () => {
  it('is a new turn when the only player who can open passes back to themselves', () => {
    const before = auctionFrom(onlyMikeCanOpen, LOTS)
    const after = auctionFrom([...onlyMikeCanOpen, pass('Mike')], LOTS)

    expect(before.bidding).toMatchObject({ turnPlayerId: id('Mike'), minimumBid: 1 })
    expect(after.bidding).toEqual(before.bidding)
    expect(turnIdentity(after)).not.toBe(turnIdentity(before))
  })

  it('is a new turn when the admin passes for that player', () => {
    const passedByAdmin: Action = { type: 'passed', playerId: id('Mike'), byAdmin: true }

    expect(turnAfter([...onlyMikeCanOpen, passedByAdmin])).not.toBe(turnAfter(onlyMikeCanOpen))
  })

  it('is the same turn when the same auction arrives twice', () => {
    const actions = [...onlyMikeCanOpen, pass('Mike')]

    expect(turnAfter([...actions])).toBe(turnAfter([...actions]))
  })

  it('changes when an undo takes back a pass to the same player', () => {
    const passed = [...onlyMikeCanOpen, pass('Mike')]

    expect(turnAfter([...passed, undo])).not.toBe(turnAfter(passed))
  })

  it('tells turns apart on a device that missed the undo between them', () => {
    const first = [...table(3), bid('Dad', 5)]
    const corrected = [...first, undo, bid('Dad', 10)]

    expect(turnAfter(corrected)).not.toBe(turnAfter(first))
  })

  it('is no turn when no lot is up', () => {
    expect(turnAfter(table(2).slice(0, -1))).toBeNull()
    expect(turnAfter([...table(2), bid('Dad', 100)], LOTS.slice(0, 1))).toBeNull()
  })
})
