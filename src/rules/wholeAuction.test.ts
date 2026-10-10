import { describe, expect, it } from 'vitest'
import { after, allowed, bid, pass, table } from '../testing/table'
import { auctionFrom, judge, type Action } from './auction'

/** Plays `plays` one at a time from `start`, checking that each is allowed when it is made. */
function played(start: Action[], plays: Action[], lots: string[]): Action[] {
  const actions = [...start]
  for (const play of plays) {
    expect(judge(actions, play, lots)).toEqual(allowed)
    actions.push(play)
  }
  return actions
}

describe('a whole auction of five lots between three players with $10 each', () => {
  const lots = ['east-14-15-16', 'east-12-13', 'east-11', 'east-10', 'east-9']
  // Dad passes the open, Mike and Sue bid it up, and Mike takes it for $4.
  const first = [pass('Dad'), bid('Mike', 2), bid('Sue', 3), pass('Dad'), bid('Mike', 4), pass('Sue')]
  // Mike opens as the winner, Dad jumps to $5, and Mike spends his last $6.
  const second = [bid('Mike', 1), pass('Sue'), bid('Dad', 5), bid('Mike', 6), pass('Dad')]
  // Mike has nothing, so Sue has the right to open. Dad and Sue fight to $10.
  const third = [pass('Sue'), pass('Dad'), bid('Sue', 7), bid('Dad', 8), bid('Sue', 9), bid('Dad', 10)]
  // Only Sue has money now, so her $1 cannot be beaten.
  const fourth = [bid('Sue', 1)]
  // The right to open goes round to Sue again, and she closes it out.
  const fifth = [pass('Sue'), bid('Sue', 3)]

  const afterPlaying = (...plays: Action[][]) => after(played(table(3, 10), plays.flat(), lots), lots)

  it('stands like this after the first lot', () => {
    expect(afterPlaying(first)).toEqual({
      stage: 'bidding',
      lot: 'east-12-13',
      highBid: null,
      turn: 'Mike',
      minimumBid: 1,
      out: [],
      balances: { Dad: 10, Mike: 6, Sue: 10 },
      owned: { Dad: [], Mike: ['east-14-15-16 $4'], Sue: [] },
      sold: ['east-14-15-16 to Mike for $4'],
    })
  })

  it('stands like this part way through the second lot', () => {
    expect(afterPlaying(first, second.slice(0, 3))).toEqual({
      stage: 'bidding',
      lot: 'east-12-13',
      highBid: 'Dad $5',
      turn: 'Mike',
      minimumBid: 6,
      out: ['Sue'],
      balances: { Dad: 10, Mike: 6, Sue: 10 },
      owned: { Dad: [], Mike: ['east-14-15-16 $4'], Sue: [] },
      sold: ['east-14-15-16 to Mike for $4'],
    })
  })

  it('stands like this after the second lot', () => {
    expect(afterPlaying(first, second)).toEqual({
      stage: 'bidding',
      lot: 'east-11',
      highBid: null,
      turn: 'Sue',
      minimumBid: 1,
      out: ['Mike'],
      balances: { Dad: 10, Mike: 0, Sue: 10 },
      owned: { Dad: [], Mike: ['east-14-15-16 $4', 'east-12-13 $6'], Sue: [] },
      sold: ['east-14-15-16 to Mike for $4', 'east-12-13 to Mike for $6'],
    })
  })

  it('stands like this part way through the third lot', () => {
    expect(afterPlaying(first, second, third.slice(0, 5))).toMatchObject({
      lot: 'east-11',
      highBid: 'Sue $9',
      turn: 'Dad',
      minimumBid: 10,
      out: ['Mike'],
    })
  })

  it('stands like this after the third lot', () => {
    expect(afterPlaying(first, second, third)).toEqual({
      stage: 'bidding',
      lot: 'east-10',
      highBid: null,
      turn: 'Sue',
      minimumBid: 1,
      out: ['Dad', 'Mike'],
      balances: { Dad: 0, Mike: 0, Sue: 10 },
      owned: { Dad: ['east-11 $10'], Mike: ['east-14-15-16 $4', 'east-12-13 $6'], Sue: [] },
      sold: ['east-14-15-16 to Mike for $4', 'east-12-13 to Mike for $6', 'east-11 to Dad for $10'],
    })
  })

  it('stands like this after the fourth lot', () => {
    expect(afterPlaying(first, second, third, fourth)).toMatchObject({
      stage: 'bidding',
      lot: 'east-9',
      turn: 'Sue',
      balances: { Dad: 0, Mike: 0, Sue: 9 },
    })
  })

  it('is complete after the fifth, with every lot owned', () => {
    expect(afterPlaying(first, second, third, fourth, fifth)).toEqual({
      stage: 'complete',
      lot: null,
      highBid: null,
      turn: null,
      minimumBid: null,
      out: null,
      balances: { Dad: 0, Mike: 0, Sue: 6 },
      owned: {
        Dad: ['east-11 $10'],
        Mike: ['east-14-15-16 $4', 'east-12-13 $6'],
        Sue: ['east-10 $1', 'east-9 $3'],
      },
      sold: [
        'east-14-15-16 to Mike for $4',
        'east-12-13 to Mike for $6',
        'east-11 to Dad for $10',
        'east-10 to Sue for $1',
        'east-9 to Sue for $3',
      ],
    })
  })

  it('has a history of all twenty bids and passes and the five sales', () => {
    const all = [first, second, third, fourth, fifth].flat()
    const history = auctionFrom(played(table(3, 10), all, lots), lots).history

    expect(history).toHaveLength(25)
    expect(history.filter((entry) => entry.type === 'sold')).toEqual([
      { type: 'sold', lotId: 'east-14-15-16', playerId: 'player-2', price: 4 },
      { type: 'sold', lotId: 'east-12-13', playerId: 'player-2', price: 6 },
      { type: 'sold', lotId: 'east-11', playerId: 'player-1', price: 10 },
      { type: 'sold', lotId: 'east-10', playerId: 'player-3', price: 1 },
      { type: 'sold', lotId: 'east-9', playerId: 'player-3', price: 3 },
    ])
  })
})

describe('a whole auction of 52 lots between 14 players with $100 each', () => {
  const lots = Array.from({ length: 52 }, (_, index) => `lot-${index + 1}`)
  const playerIds = Array.from({ length: 14 }, (_, index) => `player-${index + 1}`)
  const start: Action[] = [
    { type: 'created', name: 'Plis family', startingBalance: 100, tournamentYear: 2026 },
    ...playerIds.map((_, index): Action => ({ type: 'added', name: `Player ${index + 1}` })),
    { type: 'started' },
  ]

  // On every lot the player with the right to open passes, the next player in
  // the rotation opens at $1, and the other thirteen pass. So each lot goes
  // for $1 to the player after the one who won the last.
  const plays = lots.flatMap((_, lot): Action[] => {
    const [opener, bidder, ...rest] = playerIds.map((__, seat) => playerIds[(lot + seat) % 14])
    return [
      { type: 'passed', playerId: opener, byAdmin: false },
      { type: 'bid', playerId: bidder, amount: 1, byAdmin: false },
      ...[...rest, opener].map((playerId): Action => ({ type: 'passed', playerId, byAdmin: false })),
    ]
  })

  it('ends complete with all 52 lots sold in order', () => {
    const auction = auctionFrom(played(start, plays, lots), lots)

    expect(auction.stage).toBe('complete')
    expect(auction.bidding).toBeNull()
    expect(auction.sold.map((lot) => lot.lotId)).toEqual(lots)
  })

  it('leaves each player with the lots they won and the price of each taken off', () => {
    const auction = auctionFrom(played(start, plays, lots), lots)

    // 52 lots round 14 players: the first lot goes to player 2, so players 2
    // to 11 win four lots and players 12, 13, 14 and 1 win three.
    expect(auction.players.map((player) => [player.name, player.lots.length, player.balance])).toEqual([
      ['Player 1', 3, 97],
      ['Player 2', 4, 96],
      ['Player 3', 4, 96],
      ['Player 4', 4, 96],
      ['Player 5', 4, 96],
      ['Player 6', 4, 96],
      ['Player 7', 4, 96],
      ['Player 8', 4, 96],
      ['Player 9', 4, 96],
      ['Player 10', 4, 96],
      ['Player 11', 4, 96],
      ['Player 12', 3, 97],
      ['Player 13', 3, 97],
      ['Player 14', 3, 97],
    ])
    expect(auction.players[1].lots.map((lot) => lot.lotId)).toEqual(['lot-1', 'lot-15', 'lot-29', 'lot-43'])
  })

  it('is still selling the last lot one action before the end', () => {
    const auction = auctionFrom(played(start, plays.slice(0, -1), lots), lots)

    expect(auction.stage).toBe('bidding')
    expect(auction.bidding?.lotId).toBe('lot-52')
    expect(auction.sold).toHaveLength(51)
  })
})
