import { describe, expect, it } from 'vitest'
import { bracketFromFeed } from '../../scripts/bracketFromFeed'
import { expandedFeed } from '../testing/expandedFeed'
import { bracketFor, teamsIn, type Bracket } from './bracket'

function bracket2026(): Bracket {
  const bracket = bracketFor(2026)
  if (bracket === undefined) throw new Error('The 2026 bracket is missing.')
  return bracket
}

const conferences = new Map(teamsIn(bracket2026()).map((team) => [team.id, team.conference]))

const imported = (feed = expandedFeed()) =>
  bracketFromFeed(feed.championships[0], (teamId) => conferences.get(teamId) ?? 'Test')

describe('importing a field of 76 with 12 play-in games', () => {
  it('finds 76 different teams', () => {
    const ids = teamsIn(imported()).map((team) => team.id)

    expect(ids).toHaveLength(76)
    expect(new Set(ids).size).toBe(76)
  })

  it('fills seeds 1 to 16 of each of the four regions once', () => {
    const { lots, regions } = imported()

    expect(regions).toEqual(['East', 'West', 'South', 'Midwest'])
    for (const region of regions) {
      const seeds = lots
        .filter((lot) => lot.region === region)
        .flatMap((lot) => lot.entries.map((entry) => (entry.kind === 'team' ? entry.team.seed : entry.seed)))
      expect(seeds.sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16])
    }
  })

  it('puts both teams of each play-in game in the place the game leads to', () => {
    const playIns = imported().lots.flatMap((lot) =>
      lot.entries.flatMap((entry) =>
        entry.kind === 'playIn' ? [`${lot.id}, ${entry.seed}: ${entry.teams.map((team) => team.id).join(' or ')}`] : [],
      ),
    )

    expect(playIns).toEqual([
      'east-14-15-16, 15: test-team-107 or furman',
      'east-14-15-16, 16: test-team-105 or siena',
      'east-12-13, 12: test-team-109 or uni',
      'west-14-15-16, 16: test-team-106 or long-island',
      'west-12-13, 12: test-team-110 or high-point',
      'west-11, 11: texas or north-carolina-st',
      'south-14-15-16, 15: test-team-108 or idaho',
      'south-14-15-16, 16: prairie-view or lehigh',
      'south-12-13, 12: test-team-111 or mcneese',
      'midwest-14-15-16, 16: umbc or howard',
      'midwest-12-13, 12: test-team-112 or akron',
      'midwest-11, 11: miami-oh or smu',
    ])
  })

  it('makes the same 52 lots in the same selling order as a field of 68', () => {
    const lotIds = imported().lots.map((lot) => lot.id)

    expect(lotIds).toHaveLength(52)
    expect(lotIds).toEqual(bracket2026().lots.map((lot) => lot.id))
  })

  it('leaves the 68 teams of 2026 as they are, with the record each entered the tournament with', () => {
    const teams = teamsIn(imported()).filter((team) => !team.id.startsWith('test-team-'))

    expect(teams).toEqual(teamsIn(bracket2026()))
  })

  it('gives the same bracket before any game as after the last one', () => {
    expect(imported(expandedFeed('before-any-game'))).toEqual(imported())
  })
})

describe('importing a field that is not complete', () => {
  const feedWith = (number: number, change: (game: ReturnType<typeof gameNumbered>) => void) => {
    const feed = expandedFeed()
    change(gameNumbered(feed, number))
    return feed
  }

  const gameNumbered = (feed: ReturnType<typeof expandedFeed>, number: number) => {
    const game = feed.championships[0].games.find((each) => each.bracketPositionId === number)
    if (game === undefined) throw new Error(`No game ${number}.`)
    return game
  }

  it('is refused when two play-in games lead to one place', () => {
    const feed = feedWith(110, (game) => {
      game.victorBracketPositionId = 227
    })

    expect(() => imported(feed)).toThrow('Play-in games 110 and 112 both lead to game 227 Bottom.')
  })

  it('rejects a missing 2027 play-in even after its winner appears in the round of 64', () => {
    const feed = expandedFeed()
    const championship = feed.championships[0]
    championship.games = championship.games.filter((game) => game.bracketPositionId !== 110)

    expect(() => imported(feed)).toThrow('Expected 12 play-in games for 2027, found 11.')
  })

  it('is refused when a play-in game leads nowhere', () => {
    const feed = feedWith(110, (game) => {
      game.victorBracketPositionId = null
      game.victorGamePosition = null
    })

    expect(() => imported(feed)).toThrow('Expected 76 different teams')
  })

  it('is refused when a play-in game has one team', () => {
    const feed = feedWith(110, (game) => {
      game.teams.pop()
    })

    expect(() => imported(feed)).toThrow('Play-in game 110 does not hold two teams of one seed yet.')
  })

  it('is refused when a place has no team and no play-in game', () => {
    const feed = feedWith(201, (game) => {
      game.teams = game.teams.filter((team) => !team.isTop)
    })

    expect(() => imported(feed)).toThrow('No team at East game 201 Top yet.')
  })

  it('is refused when one team is in two places', () => {
    const feed = feedWith(110, (game) => {
      game.teams[0].seoname = 'duke'
    })

    expect(() => imported(feed)).toThrow('Expected 76 different teams, found 75 in 76 places.')
  })
})
