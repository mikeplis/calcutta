import { describe, expect, it } from 'vitest'
import { auctionFrom, judge, type Action } from './auction'

const created: Action = { type: 'created', name: 'Plis family', startingBalance: 100, tournamentYear: 2026 }

function joined(name: string): Action {
  return { type: 'joined', name }
}

describe('creating an auction', () => {
  it('gives an empty lobby with the name, starting balance and tournament year it was created with', () => {
    expect(auctionFrom([created])).toEqual({
      name: 'Plis family',
      startingBalance: 100,
      tournamentYear: 2026,
      stage: 'lobby',
      players: [],
    })
  })

  it('refuses an auction with no name', () => {
    expect(judge([], { ...created, name: '   ' })).toEqual({ legal: false, reason: 'Give the auction a name.' })
  })

  it('refuses a starting balance that is not a whole number of dollars, or is less than $1', () => {
    const refusal = { legal: false, reason: 'The starting balance must be a whole number of dollars, $1 or more.' }

    expect(judge([], { ...created, startingBalance: 99.5 })).toEqual(refusal)
    expect(judge([], { ...created, startingBalance: 0 })).toEqual(refusal)
    expect(judge([], { ...created, startingBalance: Number.NaN })).toEqual(refusal)
  })

  it('cannot happen twice', () => {
    expect(judge([created], created)).toEqual({ legal: false, reason: 'This auction has already been created.' })
  })

  it('allows a named auction with a whole-dollar starting balance', () => {
    expect(judge([], created)).toEqual({ legal: true })
  })

  it('keeps the name without the spaces typed around it', () => {
    expect(auctionFrom([{ ...created, name: '  Plis family ' }]).name).toBe('Plis family')
  })
})

describe('joining the lobby', () => {
  it('puts players in the rotation in the order they joined, each with the starting balance', () => {
    const auction = auctionFrom([created, joined('Dad'), joined('Mike'), joined('Aunt Sue')])

    expect(auction.players.map((player) => [player.name, player.balance])).toEqual([
      ['Dad', 100],
      ['Mike', 100],
      ['Aunt Sue', 100],
    ])
  })

  it('gives every player an ID of their own', () => {
    const auction = auctionFrom([created, joined('Dad'), joined('Mike'), joined('Aunt Sue')])

    expect(new Set(auction.players.map((player) => player.id)).size).toBe(3)
  })

  it('keeps a player’s ID the same as more players join', () => {
    const before = auctionFrom([created, joined('Dad')])
    const after = auctionFrom([created, joined('Dad'), joined('Mike')])

    expect(after.players[0]).toEqual(before.players[0])
  })

  it('refuses a name already in use in that lobby', () => {
    expect(judge([created, joined('Dad'), joined('Mike')], joined('Mike'))).toEqual({
      legal: false,
      reason: 'Someone called Mike has already joined. Choose a different name.',
    })
  })

  it('treats names that differ only by capitals or surrounding spaces as the same name', () => {
    expect(judge([created, joined('Mike')], joined('  mike '))).toEqual({
      legal: false,
      reason: 'Someone called Mike has already joined. Choose a different name.',
    })
  })

  it('leaves the lobby as it was when a duplicate name is in the list', () => {
    const auction = auctionFrom([created, joined('Dad'), joined('Dad'), joined('Mike')])

    expect(auction.players.map((player) => player.name)).toEqual(['Dad', 'Mike'])
  })

  it('refuses an empty name', () => {
    expect(judge([created], joined('  '))).toEqual({ legal: false, reason: 'Type a name to join.' })
  })

  it('keeps the name without the spaces typed around it', () => {
    expect(auctionFrom([created, joined(' Dad  ')]).players[0].name).toBe('Dad')
  })

  it('allows a new name', () => {
    expect(judge([created, joined('Dad')], joined('Mike'))).toEqual({ legal: true })
  })

  it('cannot happen before the auction is created', () => {
    expect(judge([], joined('Dad'))).toEqual({ legal: false, reason: 'This auction does not exist.' })
  })
})

describe('two auctions', () => {
  it('share nothing', () => {
    const first = auctionFrom([created, joined('Dad')])
    const second = auctionFrom([{ ...created, name: 'Work friends', startingBalance: 250 }, joined('Priya')])

    expect(first.players.map((player) => player.name)).toEqual(['Dad'])
    expect(second.players.map((player) => [player.name, player.balance])).toEqual([['Priya', 250]])
  })
})
