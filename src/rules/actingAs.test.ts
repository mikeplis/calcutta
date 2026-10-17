import { describe, expect, it } from 'vitest'
import { after, allowed, bid, id, LOTS, pass, refused, table, type Name } from '../testing/table'
import { auctionFrom, judge, type Action } from './auction'

// Acting as: the admin takes a turn for the player whose turn it is.
const bidFor = (name: Name, amount: number): Action => ({ type: 'bid', playerId: id(name), amount, byAdmin: true })
const passFor = (name: Name): Action => ({ type: 'passed', playerId: id(name), byAdmin: true })

describe('the admin acting as a player', () => {
  it('may bid or pass for the player whose turn it is', () => {
    expect(judge(table(3), bidFor('Dad', 5), LOTS)).toEqual(allowed)
    expect(judge(table(3), passFor('Dad'), LOTS)).toEqual(allowed)
  })

  it('may not take a turn for a player whose turn it is not', () => {
    expect(judge(table(3), bidFor('Sue', 5), LOTS)).toEqual(refused("It is Dad's turn, not Sue's."))
  })

  it('is held to the same limits as the player would be', () => {
    const actions = [...table(3, 20), bid('Dad', 5)]

    expect(judge(actions, bidFor('Mike', 5), LOTS)).toEqual(refused('The minimum bid is $6.'))
    expect(judge(actions, bidFor('Mike', 21), LOTS)).toEqual(refused('Mike has only $20 to bid with.'))
  })

  it('moves the right to open on when it passes for the opener', () => {
    expect(after([...table(3), passFor('Dad')])).toMatchObject({ highBid: null, turn: 'Mike', out: [] })
  })

  it('wins the lot for the player, who pays for it', () => {
    const sold = after([...table(3), bidFor('Dad', 5), passFor('Mike'), passFor('Sue')])

    expect(sold.sold).toEqual(['east-14-15-16 to Dad for $5'])
    expect(sold.balances).toEqual({ Dad: 95, Mike: 100, Sue: 100 })
    expect(sold).toMatchObject({ lot: 'east-12-13', turn: 'Dad' })
  })

  it('leaves the same auction as if the players had taken the turns themselves', () => {
    const { history: entered, undoable: enteredLast, ...byAdmin } = auctionFrom(
      [...table(3), bidFor('Dad', 5), passFor('Mike'), bidFor('Sue', 8)],
      LOTS,
    )
    const { history: own, undoable: ownLast, ...byPlayers } = auctionFrom([...table(3), bid('Dad', 5), pass('Mike'), bid('Sue', 8)], LOTS)

    expect(byAdmin).toEqual(byPlayers)
    expect(entered).toEqual(own.map((entry) => ({ ...entry, byAdmin: true })))
    expect(enteredLast?.action).toEqual(ownLast === null ? undefined : { ...ownLast.action, byAdmin: true })
  })

  it('is reported in the history only for the turns the admin entered', () => {
    const history = auctionFrom([...table(3), bid('Dad', 5), passFor('Mike'), pass('Sue')], LOTS).history

    expect(history).toEqual([
      { type: 'bid', lotId: 'east-14-15-16', playerId: 'player-1', amount: 5, byAdmin: false },
      { type: 'passed', lotId: 'east-14-15-16', playerId: 'player-2', byAdmin: true },
      { type: 'passed', lotId: 'east-14-15-16', playerId: 'player-3', byAdmin: false },
      { type: 'sold', lotId: 'east-14-15-16', playerId: 'player-1', price: 5 },
    ])
  })

  it('runs a whole auction of admin-added players with nobody on a device', () => {
    const actions: Action[] = [
      { type: 'created', name: 'Rehearsal', startingBalance: 100, tournamentYear: 2026 },
      { type: 'added', name: 'Dad' },
      { type: 'added', name: 'Mike' },
      { type: 'started' },
      bidFor('Dad', 3),
      passFor('Mike'),
      passFor('Dad'),
      bidFor('Mike', 4),
      passFor('Dad'),
    ]

    expect(after(actions, LOTS.slice(0, 2))).toMatchObject({
      stage: 'complete',
      sold: ['east-14-15-16 to Dad for $3', 'east-12-13 to Mike for $4'],
      balances: { Dad: 97, Mike: 96 },
    })
  })
})
