import { describe, expect, it } from 'vitest'
import { after, allowed, bid, LOTS, pass, refused, table } from '../testing/table'
import { auctionFrom, judge, type Action } from './auction'

const undo: Action = { type: 'undone' }

const NOTHING_TO_UNDO = refused('There is no bid or pass to undo.')

describe('undo during opening', () => {
  it('gives the right to open back to the player who passed', () => {
    expect(after([...table(3), pass('Dad')]).turn).toBe('Mike')

    expect(after([...table(3), pass('Dad'), undo])).toMatchObject({ lot: 'east-14-15-16', highBid: null, turn: 'Dad' })
  })

  it('takes back the opening bid, so the lot is waiting to be opened again', () => {
    expect(after([...table(3), bid('Dad', 5), undo])).toMatchObject({
      lot: 'east-14-15-16',
      highBid: null,
      turn: 'Dad',
      minimumBid: 1,
      out: [],
    })
  })

  it('takes back an opening bid made after passes, leaving the passes standing', () => {
    expect(after([...table(3), pass('Dad'), pass('Mike'), bid('Sue', 4), undo])).toMatchObject({
      highBid: null,
      turn: 'Sue',
      minimumBid: 1,
    })
  })

  it('takes back one pass of several, the most recent', () => {
    expect(after([...table(3), pass('Dad'), pass('Mike'), undo])).toMatchObject({ highBid: null, turn: 'Mike' })
  })
})

describe('undo once a lot has a bid', () => {
  it('takes back a later bid, so the earlier high bid stands and the turn returns', () => {
    expect(after([...table(3), bid('Dad', 5), bid('Mike', 6), undo])).toMatchObject({
      lot: 'east-14-15-16',
      highBid: 'Dad $5',
      turn: 'Mike',
      minimumBid: 6,
      out: [],
    })
  })

  it('takes back a pass, so the player is in again and it is their turn', () => {
    expect(after([...table(3), bid('Dad', 5), pass('Mike')])).toMatchObject({ turn: 'Sue', out: ['Mike'] })

    expect(after([...table(3), bid('Dad', 5), pass('Mike'), undo])).toMatchObject({
      highBid: 'Dad $5',
      turn: 'Mike',
      out: [],
    })
  })

  it('leaves earlier passes on the lot standing', () => {
    expect(after([...table(3), bid('Dad', 5), pass('Mike'), bid('Sue', 6), undo])).toMatchObject({
      highBid: 'Dad $5',
      turn: 'Sue',
      out: ['Mike'],
    })
  })

  it('lets the player take the turn again another way', () => {
    expect(after([...table(3), bid('Dad', 5), pass('Mike'), undo, bid('Mike', 9)])).toMatchObject({
      highBid: 'Mike $9',
      turn: 'Sue',
      out: [],
    })
  })

  it('changes no balance', () => {
    expect(after([...table(3), bid('Dad', 5), bid('Mike', 60), undo]).balances).toEqual({ Dad: 100, Mike: 100, Sue: 100 })
  })
})

describe('undo across a sale', () => {
  const sold = [...table(2), bid('Dad', 5), pass('Mike')]

  it('brings the lot back up with the high bid and the earlier turn', () => {
    expect(after(sold)).toMatchObject({ lot: 'east-12-13', turn: 'Dad', sold: ['east-14-15-16 to Dad for $5'] })

    expect(after([...sold, undo])).toMatchObject({
      stage: 'bidding',
      lot: 'east-14-15-16',
      highBid: 'Dad $5',
      turn: 'Mike',
      minimumBid: 6,
      out: [],
    })
  })

  it('gives the winner their money back and takes the lot from them', () => {
    expect(after(sold).balances).toEqual({ Dad: 95, Mike: 100 })

    expect(after([...sold, undo])).toMatchObject({
      balances: { Dad: 100, Mike: 100 },
      owned: { Dad: [], Mike: [] },
      sold: [],
    })
  })

  it('takes the bid, the pass and the sale out of the history one undo at a time', () => {
    expect(auctionFrom([...sold, undo], LOTS).history).toEqual([
      { type: 'bid', lotId: 'east-14-15-16', playerId: 'player-1', amount: 5, byAdmin: false },
    ])
    expect(auctionFrom([...sold, undo, undo], LOTS).history).toEqual([])
  })

  it('takes back a bid that sold the lot on the spot', () => {
    expect(after([...table(2), bid('Dad', 100), undo])).toMatchObject({
      lot: 'east-14-15-16',
      highBid: null,
      turn: 'Dad',
      balances: { Dad: 100, Mike: 100 },
      sold: [],
    })
  })

  it('is reached by undoing back through the next lot', () => {
    const intoNextLot = [...sold, pass('Dad'), bid('Mike', 3)]

    expect(after([...intoNextLot, undo])).toMatchObject({ lot: 'east-12-13', highBid: null, turn: 'Mike' })
    expect(after([...intoNextLot, undo, undo])).toMatchObject({ lot: 'east-12-13', highBid: null, turn: 'Dad' })
    expect(after([...intoNextLot, undo, undo, undo])).toMatchObject({
      lot: 'east-14-15-16',
      highBid: 'Dad $5',
      turn: 'Mike',
      balances: { Dad: 100, Mike: 100 },
      sold: [],
    })
  })

  it('leaves earlier sales alone', () => {
    const twoSold = [...sold, bid('Dad', 7), bid('Mike', 8), pass('Dad')]

    expect(after([...twoSold, undo])).toMatchObject({
      lot: 'east-12-13',
      highBid: 'Mike $8',
      turn: 'Dad',
      sold: ['east-14-15-16 to Dad for $5'],
      balances: { Dad: 95, Mike: 100 },
      owned: { Dad: ['east-14-15-16 $5'], Mike: [] },
    })
  })

  it('lets the lot sell again to someone else', () => {
    expect(after([...sold, undo, bid('Mike', 6), pass('Dad')])).toMatchObject({
      lot: 'east-12-13',
      turn: 'Mike',
      sold: ['east-14-15-16 to Mike for $6'],
      balances: { Dad: 100, Mike: 94 },
    })
  })
})

describe('undo across the completing sale', () => {
  const oneLot = ['south-1']
  const complete = [...table(2), bid('Dad', 30), pass('Mike')]

  it('puts the auction back into bidding with the last lot up', () => {
    expect(after(complete, oneLot)).toMatchObject({ stage: 'complete', lot: null })

    expect(after([...complete, undo], oneLot)).toMatchObject({
      stage: 'bidding',
      lot: 'south-1',
      highBid: 'Dad $30',
      turn: 'Mike',
      minimumBid: 31,
      balances: { Dad: 100, Mike: 100 },
      owned: { Dad: [], Mike: [] },
      sold: [],
    })
  })

  it('lets the auction complete again with a different outcome', () => {
    expect(after([...complete, undo, bid('Mike', 31), pass('Dad')], oneLot)).toMatchObject({
      stage: 'complete',
      sold: ['south-1 to Mike for $31'],
      balances: { Dad: 100, Mike: 69 },
    })
  })

  it('is allowed while the auction is complete', () => {
    expect(judge(complete, undo, oneLot)).toEqual(allowed)
  })

  it('keeps the lots sold before the last one', () => {
    const allThree = [...table(2), bid('Dad', 5), pass('Mike'), bid('Dad', 6), pass('Mike'), bid('Dad', 7), pass('Mike')]

    expect(after([...allThree, undo])).toMatchObject({
      stage: 'bidding',
      lot: 'east-11',
      highBid: 'Dad $7',
      turn: 'Mike',
      sold: ['east-14-15-16 to Dad for $5', 'east-12-13 to Dad for $6'],
      balances: { Dad: 89, Mike: 100 },
    })
  })

  it('reopens an auction that ended because nobody had a dollar left', () => {
    // Two players with $1 each buy a lot apiece, and the third lot can never be opened.
    const broke = [...table(2, 1), bid('Dad', 1), bid('Mike', 1)]
    expect(after(broke).stage).toBe('complete')

    expect(after([...broke, undo])).toMatchObject({
      stage: 'bidding',
      lot: 'east-12-13',
      highBid: null,
      turn: 'Mike',
      balances: { Dad: 0, Mike: 1 },
      sold: ['east-14-15-16 to Dad for $1'],
    })
  })
})

describe('repeated undo', () => {
  const turns = [bid('Dad', 5), bid('Mike', 6), pass('Sue'), bid('Dad', 10), pass('Mike')]

  it('steps back one bid or pass at a time', () => {
    // Dad's $10 with Mike and Sue out has sold the first lot.
    expect(after([...table(3), ...turns]).sold).toEqual(['east-14-15-16 to Dad for $10'])

    expect(after([...table(3), ...turns, undo])).toMatchObject({ highBid: 'Dad $10', turn: 'Mike', out: ['Sue'], sold: [] })
    expect(after([...table(3), ...turns, undo, undo])).toMatchObject({ highBid: 'Mike $6', turn: 'Dad', out: ['Sue'] })
    expect(after([...table(3), ...turns, undo, undo, undo])).toMatchObject({ highBid: 'Mike $6', turn: 'Sue', out: [] })
    expect(after([...table(3), ...turns, undo, undo, undo, undo])).toMatchObject({ highBid: 'Dad $5', turn: 'Mike' })
    expect(after([...table(3), ...turns, undo, undo, undo, undo, undo])).toMatchObject({ highBid: null, turn: 'Dad' })
  })

  it('leaves the auction exactly as it stood before each turn it takes back', () => {
    for (let kept = 0; kept < turns.length; kept++) {
      const undos = turns.slice(kept).map(() => undo)

      expect(after([...table(3), ...turns, ...undos])).toEqual(after([...table(3), ...turns.slice(0, kept)]))
    }
  })

  it('never brings back a turn that was undone', () => {
    // The second undo takes back Dad's bid. It does not restore Mike's.
    expect(after([...table(3), bid('Dad', 5), bid('Mike', 6), undo, undo])).toMatchObject({ highBid: null, turn: 'Dad' })
  })

  it('takes back turns made after an undo before those made before it', () => {
    const actions = [...table(3), bid('Dad', 5), bid('Mike', 6), undo, bid('Mike', 20), pass('Sue')]

    expect(after([...actions, undo])).toMatchObject({ highBid: 'Mike $20', turn: 'Sue', out: [] })
    expect(after([...actions, undo, undo])).toMatchObject({ highBid: 'Dad $5', turn: 'Mike' })
    expect(after([...actions, undo, undo, undo])).toMatchObject({ highBid: null, turn: 'Dad' })
    expect(judge([...actions, undo, undo, undo], undo, LOTS)).toEqual(NOTHING_TO_UNDO)
  })

  it('skips over a bid the rules refused', () => {
    // Mike's $3 is below the minimum and never counted, so the undo takes back Dad's bid.
    expect(after([...table(3), bid('Dad', 5), bid('Mike', 3), undo])).toMatchObject({ highBid: null, turn: 'Dad' })
  })
})

describe('undo with nothing to undo', () => {
  it('is refused at Start, before anyone has bid or passed', () => {
    expect(judge(table(3), undo, LOTS)).toEqual(NOTHING_TO_UNDO)
  })

  it('is refused in the lobby', () => {
    expect(judge(table(3).slice(0, -1), undo, LOTS)).toEqual(NOTHING_TO_UNDO)
  })

  it('is allowed as soon as there is one bid or one pass', () => {
    expect(judge([...table(3), bid('Dad', 5)], undo, LOTS)).toEqual(allowed)
    expect(judge([...table(3), pass('Dad')], undo, LOTS)).toEqual(allowed)
  })

  it('is refused once every bid and pass has been undone', () => {
    expect(judge([...table(3), bid('Dad', 5), pass('Mike'), undo, undo], undo, LOTS)).toEqual(NOTHING_TO_UNDO)
  })

  it('cannot go back past Start: the auction stays started with its players', () => {
    expect(after([...table(3), bid('Dad', 5), undo, undo, undo])).toEqual(after(table(3)))
    expect(after([...table(3), undo])).toMatchObject({
      stage: 'bidding',
      lot: 'east-14-15-16',
      turn: 'Dad',
      balances: { Dad: 100, Mike: 100, Sue: 100 },
    })
  })

  it('does not reopen the lobby', () => {
    const joining: Action = { type: 'joined', name: 'Ann' }

    expect(judge([...table(3), bid('Dad', 5), undo], joining, LOTS)).toEqual(
      refused('The auction has started. Nobody can join or leave now.'),
    )
  })
})

describe('what the last undo took back', () => {
  const dadsBid = { type: 'bid', lotId: 'east-14-15-16', playerId: 'player-1', amount: 5, byAdmin: false }
  const mikesPass = { type: 'passed', lotId: 'east-14-15-16', playerId: 'player-2', byAdmin: false }

  it('is nothing until the admin undoes', () => {
    expect(auctionFrom(table(2), LOTS).lastUndone).toBeNull()
    expect(auctionFrom([...table(2), bid('Dad', 5)], LOTS).lastUndone).toBeNull()
  })

  it('names an undone bid with its player, lot and amount', () => {
    expect(auctionFrom([...table(3), bid('Dad', 5), undo], LOTS).lastUndone).toEqual({ action: dadsBid, sale: null })
  })

  it('names an undone pass with its player and lot', () => {
    expect(auctionFrom([...table(3), bid('Dad', 5), pass('Mike'), undo], LOTS).lastUndone).toEqual({
      action: mikesPass,
      sale: null,
    })
  })

  it('names the sale that was reversed with it', () => {
    expect(auctionFrom([...table(2), bid('Dad', 5), pass('Mike'), undo], LOTS).lastUndone).toEqual({
      action: mikesPass,
      sale: { lotId: 'east-14-15-16', playerId: 'player-1', price: 5 },
    })
  })

  it('says when the admin had entered the undone turn', () => {
    const entered: Action = { type: 'bid', playerId: 'player-1', amount: 5, byAdmin: true }

    expect(auctionFrom([...table(3), entered, undo], LOTS).lastUndone?.action).toEqual({ ...dadsBid, byAdmin: true })
  })

  it('is the most recent one after repeated undo', () => {
    expect(auctionFrom([...table(3), bid('Dad', 5), pass('Mike'), undo, undo], LOTS).lastUndone).toEqual({
      action: dadsBid,
      sale: null,
    })
  })

  it('is cleared by the next bid or pass', () => {
    expect(auctionFrom([...table(3), bid('Dad', 5), undo, bid('Dad', 8)], LOTS).lastUndone).toBeNull()
    expect(auctionFrom([...table(3), bid('Dad', 5), undo, pass('Dad')], LOTS).lastUndone).toBeNull()
  })

  it('is the later undo, not one from before a turn that was itself undone', () => {
    // Dad's $5 is undone, Dad passes, and the pass is undone.
    expect(auctionFrom([...table(3), bid('Dad', 5), undo, pass('Dad'), undo], LOTS).lastUndone).toEqual({
      action: { type: 'passed', lotId: 'east-14-15-16', playerId: 'player-1', byAdmin: false },
      sale: null,
    })
  })
})

describe('what an undo would take back', () => {
  const dadsBid = { type: 'bid', lotId: 'east-14-15-16', playerId: 'player-1', amount: 5, byAdmin: false }
  const mikesPass = { type: 'passed', lotId: 'east-14-15-16', playerId: 'player-2', byAdmin: false }

  it('is nothing in the lobby and at Start', () => {
    expect(auctionFrom(table(2).slice(0, -1), LOTS).undoable).toBeNull()
    expect(auctionFrom(table(2), LOTS).undoable).toBeNull()
  })

  it('is the most recent bid or pass', () => {
    expect(auctionFrom([...table(3), bid('Dad', 5)], LOTS).undoable).toEqual({ action: dadsBid, sale: null })
    expect(auctionFrom([...table(3), bid('Dad', 5), pass('Mike')], LOTS).undoable).toEqual({ action: mikesPass, sale: null })
  })

  it('names the sale the turn caused, including the one that completed the auction', () => {
    const sale = { lotId: 'east-14-15-16', playerId: 'player-1', price: 5 }

    expect(auctionFrom([...table(2), bid('Dad', 5), pass('Mike')], LOTS).undoable).toEqual({ action: mikesPass, sale })
    expect(auctionFrom([...table(2), bid('Dad', 5), pass('Mike')], ['east-14-15-16'])).toMatchObject({
      stage: 'complete',
      undoable: { action: mikesPass, sale },
    })
  })

  it('steps back to the earlier turn after an undo, and is nothing once every turn is undone', () => {
    expect(auctionFrom([...table(3), bid('Dad', 5), pass('Mike'), undo], LOTS).undoable).toEqual({ action: dadsBid, sale: null })
    expect(auctionFrom([...table(3), bid('Dad', 5), pass('Mike'), undo, undo], LOTS).undoable).toBeNull()
  })

  it('ignores a turn the rules refused', () => {
    expect(auctionFrom([...table(3), bid('Dad', 5), bid('Mike', 3)], LOTS).undoable).toEqual({ action: dadsBid, sale: null })
  })

  it('is exactly what the undo then takes back, at every step', () => {
    const actions = [...table(2), bid('Dad', 5), bid('Mike', 6), undo, pass('Mike'), pass('Dad'), bid('Mike', 9), undo, undo]

    for (let length = table(2).length; length < actions.length; length++) {
      const before = auctionFrom(actions.slice(0, length), LOTS)
      const afterUndo = auctionFrom([...actions.slice(0, length), undo], LOTS)

      expect(afterUndo.lastUndone).toEqual(before.undoable)
    }
  })
})
