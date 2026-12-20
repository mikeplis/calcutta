import { readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  bracketFor,
  latestBracketYear,
  lotIn,
  lotName,
  lotNameIn,
  namesOf,
  teamsIn,
  teamsInEntry,
  teamsInLot,
  type Lot,
} from './bracket'

function bracket2026() {
  const bracket = bracketFor(2026)
  if (bracket === undefined) throw new Error('The 2026 bracket is missing.')
  return bracket
}

function lot(id: string): Lot {
  const found = bracket2026().lots.find((each) => each.id === id)
  if (found === undefined) throw new Error(`No lot ${id}.`)
  return found
}

const namesIn = (id: string) => teamsInLot(lot(id)).map((team) => team.name)

describe('the 2026 bracket', () => {
  it('has 52 lots, 13 in each of the four regions', () => {
    const { lots, regions } = bracket2026()
    expect(lots).toHaveLength(52)
    expect(regions).toHaveLength(4)
    for (const region of regions) {
      expect(lots.filter((lot) => lot.region === region)).toHaveLength(13)
    }
  })

  it('sells each region from the 14, 15 and 16 seed bundle, then the 12 and 13 seed bundle, then seeds 11 down to 1', () => {
    const { lots, regions } = bracket2026()
    expect(regions).toEqual(['East', 'West', 'South', 'Midwest'])
    expect(lots.slice(0, 13).map((each) => each.id)).toEqual([
      'east-14-15-16',
      'east-12-13',
      'east-11',
      'east-10',
      'east-9',
      'east-8',
      'east-7',
      'east-6',
      'east-5',
      'east-4',
      'east-3',
      'east-2',
      'east-1',
    ])
    expect(lots.map(lotName)).toEqual(
      regions.flatMap((region) =>
        ['14/15/16', '12/13', '11', '10', '9', '8', '7', '6', '5', '4', '3', '2', '1'].map(
          (seeds) => `${region} ${seeds}`,
        ),
      ),
    )
  })

  it('sells seeds 14, 15 and 16 of a region as one bundle, and seeds 12 and 13 as another', () => {
    expect(namesIn('east-14-15-16')).toEqual(['North Dakota St.', 'Furman', 'Siena'])
    expect(namesIn('east-12-13')).toEqual(['Northern Iowa', 'Cal Baptist'])
    expect(namesIn('west-14-15-16')).toEqual(['Kennesaw St.', 'Queens (N.C.)', 'Long Island'])
    expect(namesIn('south-12-13')).toEqual(['McNeese', 'Troy'])
  })

  it('sells every other seed as a lot of one team', () => {
    expect(namesIn('east-1')).toEqual(['Duke'])
    expect(namesIn('west-2')).toEqual(['Purdue'])
    expect(namesIn('south-11')).toEqual(['VCU'])
    expect(namesIn('midwest-1')).toEqual(['Michigan'])
  })

  it('holds a play-in slot as one entry with both teams, where its seed sits', () => {
    // 11 seeds: a lot by itself.
    expect(lot('west-11').entries).toHaveLength(1)
    expect(lot('west-11').entries[0].kind).toBe('playIn')
    expect(namesIn('west-11')).toEqual(['Texas', 'NC State'])
    expect(lot('midwest-11').entries).toHaveLength(1)
    expect(namesIn('midwest-11')).toEqual(['Miami (Ohio)', 'SMU'])

    // 16 seeds: the third entry of the bundle.
    expect(lot('midwest-14-15-16').entries.map((entry) => entry.kind)).toEqual(['team', 'team', 'playIn'])
    expect(namesIn('midwest-14-15-16')).toEqual(['Wright St.', 'Tennessee St.', 'UMBC', 'Howard'])
    expect(lot('south-14-15-16').entries.map((entry) => entry.kind)).toEqual(['team', 'team', 'playIn'])
    expect(namesIn('south-14-15-16')).toEqual(['Penn', 'Idaho', 'Prairie View A&M', 'Lehigh'])

    const playIns = bracket2026().lots.flatMap((each) => each.entries.filter((entry) => entry.kind === 'playIn'))
    expect(playIns).toHaveLength(4)
    for (const playIn of playIns) {
      expect(playIn.teams.map((team) => team.seed)).toEqual([playIn.seed, playIn.seed])
    }
  })

  it('has 68 teams, each with its own fixed ID', () => {
    const ids = teamsIn(bracket2026()).map((team) => team.id)
    expect(ids).toHaveLength(68)
    expect(new Set(ids).size).toBe(68)
    expect(ids).toContain('north-carolina-st')
    expect(ids).toContain('st-johns-ny')
  })

  it('gives each team its name, seed, region, logo, record going into the tournament and conference', () => {
    expect(teamsInLot(lot('east-1'))).toEqual([
      {
        id: 'duke',
        name: 'Duke',
        seed: 1,
        region: 'East',
        logoUrl: 'https://www.ncaa.com/sites/default/files/images/logos/schools/d/duke.70.png',
        record: '32-2',
        conference: 'ACC',
      },
    ])
    // A play-in team's record does not count its play-in game.
    expect(teamsInLot(lot('midwest-14-15-16')).find((team) => team.id === 'howard')).toMatchObject({
      seed: 16,
      region: 'Midwest',
      record: '23-10',
      conference: 'MEAC',
    })
    for (const team of teamsIn(bracket2026())) {
      expect(team.logoUrl).toMatch(/^https:\/\/www\.ncaa\.com\/.+\.png$/)
      expect(team.record).toMatch(/^\d+-\d+$/)
      expect(team.conference).not.toBe('')
      expect(team.name).not.toBe('')
    }
  })
})

describe('looking a bracket up by tournament year', () => {
  it('gives the bracket for that year', () => {
    expect(bracketFor(2026)?.year).toBe(2026)
  })

  it('gives nothing for a year the app has no bracket for', () => {
    expect(bracketFor(1985)).toBeUndefined()
  })

  it('creates new auctions for the newest year that has a bracket', () => {
    const shippedYears = readdirSync(new URL('./years', import.meta.url))
      .filter((file) => /^\d{4}\.json$/.test(file))
      .map((file) => Number(file.slice(0, 4)))

    expect(latestBracketYear()).toBe(Math.max(...shippedYears))
    expect(bracketFor(latestBracketYear())?.year).toBe(latestBracketYear())
  })
})

describe('looking a lot up by its ID', () => {
  it('gives the lot of that year', () => {
    expect(lotIn(2026, 'midwest-14-15-16')).toBe(lot('midwest-14-15-16'))
    expect(lotNameIn(2026, 'midwest-14-15-16')).toBe('Midwest 14/15/16')
  })

  it('gives nothing, and the ID for a name, when the year or the lot is unknown', () => {
    expect(lotIn(2026, 'north-1')).toBeUndefined()
    expect(lotIn(1985, 'midwest-14-15-16')).toBeUndefined()
    expect(lotNameIn(2026, 'north-1')).toBe('north-1')
    expect(lotNameIn(1985, 'midwest-14-15-16')).toBe('midwest-14-15-16')
  })
})

describe('one place in the bracket in words', () => {
  it('is the name of its team', () => {
    const [entry] = lot('east-1').entries
    expect(teamsInEntry(entry)).toHaveLength(1)
    expect(namesOf(teamsInEntry(entry))).toBe(teamsInEntry(entry)[0].name)
  })

  it('is both teams of a play-in slot, joined by "or"', () => {
    const playIn = lot('midwest-14-15-16').entries.find((entry) => entry.kind === 'playIn')
    if (playIn === undefined) throw new Error('No play-in slot in that lot.')
    expect(namesOf(teamsInEntry(playIn))).toBe('UMBC or Howard')
  })
})
