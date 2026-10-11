import { describe, expect, it } from 'vitest'
import { auctionFrom, type Action } from '../../rules/auction'
import { bid, id, LOTS, pass, table } from '../../testing/table'
import { historyLines, turnsByLot } from './historyLines'

const lotNames: Record<string, string> = { 'east-14-15-16': 'East 14/15/16', 'east-12-13': 'East 12/13' }
const nameOfLot = (lotId: string) => lotNames[lotId] ?? lotId

const linesAfter = (actions: Action[]) => historyLines(auctionFrom(actions, LOTS), nameOfLot)

const forDad = (amount: number): Action => ({ type: 'bid', playerId: id('Dad'), amount, byAdmin: true })
const passFor = (name: 'Dad' | 'Mike' | 'Sue'): Action => ({ type: 'passed', playerId: id(name), byAdmin: true })

describe('the history in words', () => {
  it('has nothing to say before the first bid or pass', () => {
    expect(linesAfter(table(3))).toEqual([])
  })

  it('names the player who bid and the amount, and the player who passed', () => {
    expect(linesAfter([...table(3), bid('Dad', 5), pass('Mike')]).map((line) => line.text)).toEqual([
      'Dad bid $5',
      'Mike passed',
    ])
  })

  it('says which bids and passes the admin entered', () => {
    expect(linesAfter([...table(3), forDad(5), pass('Mike'), passFor('Sue')])).toMatchObject([
      { text: 'Dad bid $5, entered by the admin', byAdmin: true },
      { text: 'Mike passed', byAdmin: false },
      { text: 'Sue passed, entered by the admin', byAdmin: true },
      { text: 'Dad won East 14/15/16 for $5', byAdmin: false },
    ])
  })

  it('marks nothing as the admin’s when every player took their own turn', () => {
    const lines = linesAfter([...table(2), bid('Dad', 5), pass('Mike'), pass('Dad'), bid('Mike', 1)])

    expect(lines.map((line) => line.text)).toEqual([
      'Dad bid $5',
      'Mike passed',
      'Dad won East 14/15/16 for $5',
      'Dad passed',
      'Mike bid $1',
    ])
    expect(lines.every((line) => !line.byAdmin)).toBe(true)
  })

  it('says which lot each line belongs to, so a list can be split by lot', () => {
    const lines = linesAfter([...table(2), forDad(5), passFor('Mike'), passFor('Dad')])

    expect(lines.map((line) => line.lotId)).toEqual(['east-14-15-16', 'east-14-15-16', 'east-14-15-16', 'east-12-13'])
  })

  it('splits the bids and passes by lot and leaves the sales to the list of sold lots', () => {
    const lots = turnsByLot(linesAfter([...table(2), bid('Dad', 5), pass('Mike'), pass('Dad'), bid('Mike', 1)]))

    expect(lots.map((lot) => ({ lotId: lot.lotId, texts: lot.lines.map((line) => line.text) }))).toEqual([
      { lotId: 'east-14-15-16', texts: ['Dad bid $5', 'Mike passed'] },
      { lotId: 'east-12-13', texts: ['Dad passed', 'Mike bid $1'] },
    ])
  })
})
