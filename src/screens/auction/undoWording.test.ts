import { describe, expect, it } from 'vitest'
import { auctionFrom, type Action } from '../../rules/auction'
import { bid, LOTS, pass, table } from '../../testing/table'
import { undoLabel } from './undoWording'

const lotNames: Record<string, string> = { 'east-14-15-16': 'East 14/15/16', 'east-12-13': 'East 12/13' }
const nameOfLot = (lotId: string) => lotNames[lotId] ?? lotId

const labelAfter = (actions: Action[]) => undoLabel(auctionFrom(actions, LOTS), nameOfLot)

const undo: Action = { type: 'undone' }

describe('the Undo button', () => {
  it('has nothing to undo at Start', () => {
    expect(labelAfter(table(3))).toBe('Nothing to undo')
  })

  it('names the most recent bid or pass', () => {
    expect(labelAfter([...table(3), bid('Dad', 5)])).toBe("Undo Dad's $5 bid")
    expect(labelAfter([...table(3), bid('Dad', 5), pass('Mike')])).toBe("Undo Mike's pass")
  })

  it('names the sale that goes with the turn', () => {
    expect(labelAfter([...table(2), bid('Dad', 5), pass('Mike')])).toBe("Undo Mike's pass, which sold East 14/15/16 to Dad")
  })

  it('names the earlier turn once the latest has been undone', () => {
    expect(labelAfter([...table(2), bid('Dad', 5), pass('Mike'), undo])).toBe("Undo Dad's $5 bid")
  })
})
