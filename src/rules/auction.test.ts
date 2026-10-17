import { describe, expect, it } from 'vitest'
import * as rules from './auction'
import type { Action } from './auction'

// Every auction in this file has the same two lots to sell. These tests are
// about the lobby, where the lots do not matter beyond there being some.
const LOTS = ['east-14-15-16', 'east-12-13']
const auctionFrom = (actions: readonly Action[]) => rules.auctionFrom(actions, LOTS)
const judge = (actions: readonly Action[], action: Action) => rules.judge(actions, action, LOTS)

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
      bidding: null,
      sold: [],
      history: [],
      lastUndone: null,
      undoable: null,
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

const added = (name: string): Action => ({ type: 'added', name })

describe('the admin adding a player', () => {
  it('puts the player in the rotation like any other, with the starting balance', () => {
    const auction = auctionFrom([created, joined('Dad'), added('Grandma'), joined('Mike')])

    expect(auction.players.map((player) => [player.name, player.balance])).toEqual([
      ['Dad', 100],
      ['Grandma', 100],
      ['Mike', 100],
    ])
  })

  it('gives the added player an ID no other player has', () => {
    const auction = auctionFrom([created, joined('Dad'), added('Grandma'), joined('Mike'), added('Uncle Bob')])

    expect(new Set(auction.players.map((player) => player.id)).size).toBe(4)
  })

  it('refuses a name already in use, whether that player joined or was added', () => {
    const refusal = { legal: false, reason: 'Someone called Grandma has already joined. Choose a different name.' }

    expect(judge([created, added('Grandma')], added('grandma'))).toEqual(refusal)
    expect(judge([created, added('Grandma')], joined('Grandma'))).toEqual(refusal)
    expect(judge([created, joined('Grandma')], added(' Grandma '))).toEqual(refusal)
  })

  it('refuses an empty name', () => {
    expect(judge([created], added(' '))).toEqual({ legal: false, reason: 'Type the name of the player to add.' })
  })
})

const removed = (playerId: string): Action => ({ type: 'removed', playerId })

/** The ID the rules gave the player called `name` after `actions`. */
function idOf(actions: Action[], name: string): string {
  const player = auctionFrom(actions).players.find((candidate) => candidate.name === name)
  if (player === undefined) throw new Error(`${name} is not in the auction.`)
  return player.id
}

function namesAfter(actions: Action[]): string[] {
  return auctionFrom(actions).players.map((player) => player.name)
}

describe('the admin removing a player in the lobby', () => {
  const lobby = [created, joined('Dad'), joined('Mikee'), added('Grandma')]

  it('takes the player out and leaves the others in the order they were', () => {
    expect(namesAfter([...lobby, removed(idOf(lobby, 'Mikee'))])).toEqual(['Dad', 'Grandma'])
  })

  it('removes a player the admin added as well as one who joined', () => {
    expect(namesAfter([...lobby, removed(idOf(lobby, 'Grandma'))])).toEqual(['Dad', 'Mikee'])
  })

  it('frees the name, and puts whoever takes it at the end of the rotation', () => {
    const afterRemoval = [...lobby, removed(idOf(lobby, 'Dad'))]

    expect(judge(afterRemoval, joined('Dad'))).toEqual({ legal: true })
    expect(namesAfter([...afterRemoval, joined('Dad')])).toEqual(['Mikee', 'Grandma', 'Dad'])
  })

  it('never gives a removed player’s ID to a later player', () => {
    const removedId = idOf(lobby, 'Grandma')
    const after = auctionFrom([...lobby, removed(removedId), joined('Mike'), added('Aunt Sue')])

    expect(after.players.map((player) => player.id)).not.toContain(removedId)
    expect(new Set(after.players.map((player) => player.id)).size).toBe(4)
  })

  it('leaves the other players’ IDs as they were', () => {
    const before = auctionFrom(lobby)
    const after = auctionFrom([...lobby, removed(idOf(lobby, 'Mikee'))])

    expect(after.players).toEqual([before.players[0], before.players[2]])
  })

  it('refuses to remove a player who is not in the lobby', () => {
    const refusal = { legal: false, reason: 'That player is not in this auction.' }
    const mikee = idOf(lobby, 'Mikee')

    expect(judge(lobby, removed('nobody'))).toEqual(refusal)
    expect(judge([...lobby, removed(mikee)], removed(mikee))).toEqual(refusal)
  })
})

const started: Action = { type: 'started' }

describe('starting the auction', () => {
  const tooFew = { legal: false, reason: 'At least two players must be in before the auction can start.' }

  it('is refused with nobody in', () => {
    expect(judge([created], started)).toEqual(tooFew)
  })

  it('is refused with one player in', () => {
    expect(judge([created, joined('Dad')], started)).toEqual(tooFew)
  })

  it('is refused when a removal has left fewer than two players', () => {
    const lobby = [created, joined('Dad'), joined('Mike')]

    expect(judge([...lobby, removed(idOf(lobby, 'Mike'))], started)).toEqual(tooFew)
  })

  it('leaves the auction in the lobby when it is refused', () => {
    expect(auctionFrom([created, joined('Dad'), started]).stage).toBe('lobby')
  })

  it('is allowed with two players in, whether they joined or were added', () => {
    expect(judge([created, joined('Dad'), joined('Mike')], started)).toEqual({ legal: true })
    expect(judge([created, added('Dad'), added('Mike')], started)).toEqual({ legal: true })
  })

  it('moves the auction from the lobby to bidding', () => {
    expect(auctionFrom([created, joined('Dad'), joined('Mike')]).stage).toBe('lobby')
    expect(auctionFrom([created, joined('Dad'), joined('Mike'), started]).stage).toBe('bidding')
  })

  it('fixes the rotation as the players who were in, in the order they got in', () => {
    const lobby = [created, joined('Dad'), joined('Mikee'), added('Grandma'), joined('Mike')]
    const before = auctionFrom([...lobby, removed(idOf(lobby, 'Mikee'))])
    const after = auctionFrom([...lobby, removed(idOf(lobby, 'Mikee')), started])

    expect(after.players.map((player) => player.name)).toEqual(['Dad', 'Grandma', 'Mike'])
    expect(after.players).toEqual(before.players)
  })
})

describe('after Start', () => {
  const underWay = [created, joined('Dad'), joined('Mike'), added('Grandma'), started]
  const closed = { legal: false, reason: 'The auction has started. Nobody can join or leave now.' }

  it('refuses a join', () => {
    expect(judge(underWay, joined('Aunt Sue'))).toEqual(closed)
  })

  it('refuses the admin adding a player', () => {
    expect(judge(underWay, added('Aunt Sue'))).toEqual(closed)
  })

  it('refuses the admin removing a player', () => {
    expect(judge(underWay, removed(idOf(underWay, 'Grandma')))).toEqual(closed)
  })

  it('refuses a second Start', () => {
    expect(judge(underWay, started)).toEqual({ legal: false, reason: 'The auction has already started.' })
  })

  it('keeps the players and their balances as they were at Start whatever is tried', () => {
    const atStart = auctionFrom(underWay)
    const after = auctionFrom([
      ...underWay,
      joined('Aunt Sue'),
      added('Uncle Bob'),
      removed(idOf(underWay, 'Dad')),
      started,
    ])

    expect(after).toEqual(atStart)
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
