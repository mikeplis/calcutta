import { describe, expect, it } from 'vitest'
import type { Lot, Team } from '../../bracket/bracket'
import { teamNames } from './lotText'

const team = (name: string, seed: number): Team => ({
  id: name.toLowerCase(),
  name,
  seed,
  region: 'East',
  logoUrl: '',
  record: '20-10',
  conference: 'Big East',
})

describe('the teams of a lot in a line of text', () => {
  it('names the one team of a single-team lot', () => {
    const lot: Lot = { id: 'east-1', region: 'East', seeds: [1], entries: [{ kind: 'team', team: team('Duke', 1) }] }

    expect(teamNames(lot)).toBe('Duke')
  })

  it('names every team of a bundle', () => {
    const lot: Lot = {
      id: 'east-12-13',
      region: 'East',
      seeds: [12, 13],
      entries: [
        { kind: 'team', team: team('Drake', 12) },
        { kind: 'team', team: team('Yale', 13) },
      ],
    }

    expect(teamNames(lot)).toBe('Drake, Yale')
  })

  it('names both teams of a play-in slot as one entry', () => {
    const lot: Lot = {
      id: 'east-14-15-16',
      region: 'East',
      seeds: [14, 15, 16],
      entries: [
        { kind: 'team', team: team('Furman', 14) },
        { kind: 'team', team: team('Siena', 15) },
        { kind: 'playIn', seed: 16, teams: [team('Howard', 16), team('Wagner', 16)] },
      ],
    }

    expect(teamNames(lot)).toBe('Furman, Siena, Howard or Wagner')
  })
})
