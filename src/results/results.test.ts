import { describe, expect, it } from 'vitest'
import { bracketFromFeed } from '../../scripts/bracketFromFeed'
import { bracketFor, teamsIn } from '../bracket/bracket'
import { expandedFeed } from '../testing/expandedFeed'
import { savedFeed, type SavedFeed } from './fixtures/feeds'
import { readFeed, resultsFrom, teamIn, UnreadableFeed, type DecidedGames, type TeamResult } from './results'

function bracket2026() {
  const bracket = bracketFor(2026)
  if (bracket === undefined) throw new Error('The 2026 bracket is missing.')
  return bracket
}

/** The reader from end to end: the results a feed response and any corrections come to. */
const resultsOf = (feed: unknown, corrections: DecidedGames = {}) =>
  resultsFrom(bracket2026(), readFeed(feed, bracket2026()), corrections)

const read = (moment: SavedFeed) => resultsOf(savedFeed(moment))

describe('before any game', () => {
  it('gives every team in the bracket no wins and does not eliminate it', () => {
    const results = read('before-any-game')

    expect(Object.keys(results.teams).sort()).toEqual(
      teamsIn(bracket2026())
        .map((team) => team.id)
        .sort(),
    )
    expect(Object.keys(results.teams)).toHaveLength(68)
    for (const team of Object.values(results.teams)) {
      expect(team).toEqual({ roundsWon: [], eliminated: false, lostPlayIn: false })
    }
    expect(results.errors).toEqual([])
  })
})

describe('during the play-in games', () => {
  it('eliminates the loser of a finished play-in game', () => {
    const { teams } = read('during-play-in')

    expect(teams['umbc']).toEqual({ roundsWon: [], eliminated: true, lostPlayIn: true })
    expect(teams['north-carolina-st']).toEqual({ roundsWon: [], eliminated: true, lostPlayIn: true })
  })

  it('gives the winner of a play-in game no win for it', () => {
    const { teams } = read('during-play-in')

    expect(teams['howard']).toEqual({ roundsWon: [], eliminated: false, lostPlayIn: false })
    expect(teams['texas']).toEqual({ roundsWon: [], eliminated: false, lostPlayIn: false })
  })

  it('leaves every team that has not played with no wins and not eliminated', () => {
    const { teams, errors } = read('during-play-in')

    const touched = Object.entries(teams).filter(([, team]) => team.eliminated || team.roundsWon.length > 0)
    expect(touched.map(([id]) => id).sort()).toEqual(['north-carolina-st', 'umbc'])
    expect(errors).toEqual([])
  })
})

describe('part way through the round of 64', () => {
  it('eliminates all four play-in losers and nobody else who has not lost', () => {
    const { teams } = read('mid-round1-live')

    for (const id of ['umbc', 'north-carolina-st', 'lehigh', 'smu']) {
      expect(teams[id]).toEqual({ roundsWon: [], eliminated: true, lostPlayIn: true })
    }
    expect(idsWhere(teams, (team) => team.eliminated)).toEqual(
      ['umbc', 'north-carolina-st', 'lehigh', 'smu', 'ohio-st', 'south-fla', 'troy', 'wisconsin'].sort(),
    )
  })

  it('gives round 1 to the winner of each finished game and eliminates the loser', () => {
    const { teams } = read('mid-round1-live')

    expect(idsWhere(teams, (team) => team.roundsWon.length > 0)).toEqual(['high-point', 'louisville', 'nebraska', 'tcu'])
    expect(teams['tcu']).toEqual({ roundsWon: [1], eliminated: false, lostPlayIn: false })
    expect(teams['ohio-st']).toEqual({ roundsWon: [], eliminated: true, lostPlayIn: false })
  })

  it('gives neither team in a game still being played a win or an elimination, whatever the score', () => {
    const { teams, errors } = read('mid-round1-live')

    // Duke led Siena 63 to 61 when this was captured.
    expect(teams['duke']).toEqual({ roundsWon: [], eliminated: false, lostPlayIn: false })
    expect(teams['siena']).toEqual({ roundsWon: [], eliminated: false, lostPlayIn: false })
    expect(errors).toEqual([])
  })
})

describe('part way through round 2', () => {
  it('gives a team rounds 1 and 2 once it has won in both', () => {
    const { teams } = read('mid-round2-live')

    expect(teams['duke']).toEqual({ roundsWon: [1, 2], eliminated: false, lostPlayIn: false })
    expect(idsWhere(teams, (team) => team.roundsWon.includes(2))).toEqual([
      'duke',
      'houston',
      'michigan',
      'michigan-st',
      'texas',
    ])
  })

  it('keeps the round 1 win of a team that then lost in round 2', () => {
    const { teams } = read('mid-round2-live')

    expect(teams['tcu']).toEqual({ roundsWon: [1], eliminated: true, lostPlayIn: false })
  })

  it('has 32 teams with a round 1 win and 41 teams eliminated: 4 in play-in games, 32 in round 1 and 5 in round 2', () => {
    const { teams, errors } = read('mid-round2-live')

    expect(idsWhere(teams, (team) => team.roundsWon.includes(1))).toHaveLength(32)
    expect(idsWhere(teams, (team) => team.eliminated)).toHaveLength(41)
    expect(errors).toEqual([])
  })
})

describe('the complete tournament', () => {
  it('gives the champion all six rounds and leaves it the one team not eliminated', () => {
    const { teams, errors } = read('complete')

    expect(teams['michigan']).toEqual({ roundsWon: [1, 2, 3, 4, 5, 6], eliminated: false, lostPlayIn: false })
    expect(idsWhere(teams, (team) => !team.eliminated)).toEqual(['michigan'])
    expect(Object.keys(teams)).toHaveLength(68)
    expect(errors).toEqual([])
  })

  it('gives the losing finalist five rounds and eliminates it', () => {
    expect(read('complete').teams['uconn']).toEqual({ roundsWon: [1, 2, 3, 4, 5], eliminated: true, lostPlayIn: false })
  })

  it('does not count a play-in win among the rounds of a team that went on to win twice', () => {
    expect(read('complete').teams['texas']).toEqual({ roundsWon: [1, 2], eliminated: true, lostPlayIn: false })
  })

  it('tells a play-in winner that lost in round 1 from a play-in loser', () => {
    const { teams } = read('complete')

    expect(teams['howard']).toEqual({ roundsWon: [], eliminated: true, lostPlayIn: false })
    expect(teams['umbc']).toEqual({ roundsWon: [], eliminated: true, lostPlayIn: true })
  })

  it('has as many winners of each round as the round has games', () => {
    const { teams } = read('complete')

    const winnersOf = (round: number) => idsWhere(teams, (team) => team.roundsWon.includes(round)).length
    expect([1, 2, 3, 4, 5, 6].map(winnersOf)).toEqual([32, 16, 8, 4, 2, 1])
  })
})

describe('a field of 76 with 12 play-in games', () => {
  const bracket = bracketFromFeed(expandedFeed().championships[0], () => 'Test')

  it('gives the 12 play-in winners no win and eliminates the 12 losers', () => {
    const feed = expandedFeed()
    for (const game of feed.championships[0].games) {
      if (game.bracketPositionId > 200) for (const team of game.teams) team.isWinner = false
    }

    const { teams, errors } = resultsFrom(bracket, readFeed(feed, bracket))

    expect(idsWhere(teams, (team) => team.lostPlayIn && team.eliminated)).toEqual([
      'lehigh',
      'north-carolina-st',
      'smu',
      'test-team-105',
      'test-team-106',
      'test-team-107',
      'test-team-108',
      'test-team-109',
      'test-team-110',
      'test-team-111',
      'test-team-112',
      'umbc',
    ])
    expect(idsWhere(teams, (team) => team.eliminated)).toHaveLength(12)
    expect(idsWhere(teams, (team) => team.roundsWon.length > 0)).toEqual([])
    expect(errors).toEqual([])
  })

  it('has one team of the 76 left at the end, and as many winners of each round as the round has games', () => {
    const { teams, errors } = resultsFrom(bracket, readFeed(expandedFeed(), bracket))

    const winnersOf = (round: number) => idsWhere(teams, (team) => team.roundsWon.includes(round)).length
    expect(Object.keys(teams)).toHaveLength(76)
    expect(idsWhere(teams, (team) => !team.eliminated)).toEqual(['michigan'])
    expect([1, 2, 3, 4, 5, 6].map(winnersOf)).toEqual([32, 16, 8, 4, 2, 1])
    expect(errors).toEqual([])
  })
})

describe('a game decided without being played', () => {
  it('goes by the winner the feed names, not by the score or the state of the game', () => {
    // The feed reports a forfeit this way. It did in 2021.
    const feed = changedFeed('complete', (games) => {
      const game = gameNumbered(games, 203)
      game.gameState = 'A'
      for (const team of game.teams) team.score = null
    })

    const { teams } = resultsOf(feed)

    expect(teams['st-johns-ny'].roundsWon).toEqual([1, 2])
    expect(teams['uni']).toEqual({ roundsWon: [], eliminated: true, lostPlayIn: false })
  })
})

describe('a team in the feed that is not in the bracket', () => {
  const feed = changedFeed('complete', (games) => {
    for (const game of games) {
      for (const team of game.teams) {
        if (team.seoname === 'st-johns-ny') team.seoname = 'saint-johns'
      }
    }
  })

  it('is reported as an error, once', () => {
    const { errors } = resultsOf(feed)

    expect(errors).toEqual(['The feed has a team "saint-johns" that is not in the 2026 bracket.'])
  })

  it('gets no results of its own, and the bracket team it should have been is left as not played', () => {
    const { teams } = resultsOf(feed)

    expect(teams['saint-johns']).toBeUndefined()
    expect(teams['st-johns-ny']).toEqual({ roundsWon: [], eliminated: false, lostPlayIn: false })
  })

  it('does not stop the teams it played from getting their results', () => {
    const { teams } = resultsOf(feed)

    // St. John's beat Northern Iowa and Kansas, then lost to Duke.
    expect(teams['uni'].eliminated).toBe(true)
    expect(teams['kansas'].eliminated).toBe(true)
    expect(teams['duke'].roundsWon).toEqual([1, 2, 3])
  })
})

describe('a response that is not a bracket', () => {
  it.each([
    ['an error page', 'Resource not found'],
    ['nothing', null],
    ['a year with no championship', { championships: [] }],
    ['a championship with no games', { championships: [{ games: [] }] }],
    ['games with no teams listed', { championships: [{ games: [{ bracketPositionId: 201 }] }] }],
  ])('is refused when it is %s', (_what, response) => {
    expect(() => resultsOf(response)).toThrow(UnreadableFeed)
  })
})

describe('a correction', () => {
  it('decides a game the feed has not decided', () => {
    // Game 203 is St. John's against Northern Iowa, unplayed at this moment.
    const { teams, errors } = resultsOf(savedFeed('mid-round1-live'), {
      '203': { winner: 'uni', loser: 'st-johns-ny' },
    })

    expect(teams['uni']).toEqual({ roundsWon: [1], eliminated: false, lostPlayIn: false })
    expect(teams['st-johns-ny']).toEqual({ roundsWon: [], eliminated: true, lostPlayIn: false })
    expect(errors).toEqual([])
  })

  it('is used in place of what the feed says about that game', () => {
    // The feed has Michigan beating UConn in game 701, the championship game.
    const { teams } = resultsOf(savedFeed('complete'), {
      '701': { winner: 'uconn', loser: 'michigan' },
    })

    expect(teams['uconn']).toEqual({ roundsWon: [1, 2, 3, 4, 5, 6], eliminated: false, lostPlayIn: false })
    expect(teams['michigan']).toEqual({ roundsWon: [1, 2, 3, 4, 5], eliminated: true, lostPlayIn: false })
  })

  it('changes nothing about any other game', () => {
    const corrected = resultsOf(savedFeed('complete'), {
      '701': { winner: 'uconn', loser: 'michigan' },
    })

    const others = (teams: Record<string, TeamResult>) =>
      Object.entries(teams).filter(([id]) => id !== 'michigan' && id !== 'uconn')
    expect(others(corrected.teams)).toHaveLength(66)
    expect(others(corrected.teams)).toEqual(others(read('complete').teams))
  })

  it('of a play-in game eliminates the loser and gives the winner no win', () => {
    const { teams } = resultsOf(savedFeed('before-any-game'), {
      '101': { winner: 'umbc', loser: 'howard' },
    })

    expect(teams['umbc']).toEqual({ roundsWon: [], eliminated: false, lostPlayIn: false })
    expect(teams['howard']).toEqual({ roundsWon: [], eliminated: true, lostPlayIn: true })
  })

  it('that names a team not in the bracket is reported and left out', () => {
    const { teams, errors } = resultsOf(savedFeed('before-any-game'), {
      '203': { winner: 'northern-iowa', loser: 'st-johns-ny' },
    })

    expect(errors).toEqual(['The correction for game 203 names a team "northern-iowa" that is not in the 2026 bracket.'])
    expect(teams['st-johns-ny']).toEqual({ roundsWon: [], eliminated: false, lostPlayIn: false })
  })

  it('stored under something that is not a game number is reported and left out', () => {
    const { teams, errors } = resultsOf(savedFeed('before-any-game'), {
      'round-1': { winner: 'uni', loser: 'st-johns-ny' },
    })

    expect(errors).toEqual(['There is a correction for game "round-1", which is not a game number.'])
    expect(teams['uni'].roundsWon).toEqual([])
  })

  it('that is not a winner and a loser is reported and left out', () => {
    const { teams, errors } = resultsOf(savedFeed('before-any-game'), {
      '203': 'uni',
    } as unknown as DecidedGames)

    expect(errors).toEqual(['The correction for game 203 is not a winner and a loser.'])
    expect(teams['uni'].roundsWon).toEqual([])
  })
})

describe('the team an entry in a lot has come down to', () => {
  const entryOf = (lotId: string, seed: number) => {
    const lot = bracket2026().lots.find((each) => each.id === lotId)
    if (lot === undefined) throw new Error(`No lot ${lotId}.`)
    return lot.entries[lot.seeds.indexOf(seed)]
  }

  it('is the team itself for an entry that is one team', () => {
    expect(teamIn(entryOf('east-1', 1), read('before-any-game'))?.id).toBe('duke')
  })

  it('is nobody yet for a play-in slot whose play-in game is undecided', () => {
    expect(teamIn(entryOf('west-11', 11), read('before-any-game'))).toBeNull()
  })

  it('is the winner of the play-in game for a play-in slot', () => {
    expect(teamIn(entryOf('west-11', 11), read('during-play-in'))?.id).toBe('texas')
    expect(teamIn(entryOf('midwest-14-15-16', 16), read('during-play-in'))?.id).toBe('howard')
  })

  it('is still the play-in winner after that team has been eliminated in a later round', () => {
    expect(teamIn(entryOf('midwest-14-15-16', 16), read('complete'))?.id).toBe('howard')
    expect(teamIn(entryOf('west-11', 11), read('complete'))?.id).toBe('texas')
  })
})

interface ChangeableGame {
  bracketPositionId: number
  gameState: string
  teams: { seoname: string; score: number | null; isWinner: boolean }[]
}

/** A saved feed with something about its games altered. */
function changedFeed(moment: SavedFeed, change: (games: ChangeableGame[]) => void): unknown {
  const feed = savedFeed(moment) as { championships: { games: ChangeableGame[] }[] }
  change(feed.championships[0].games)
  return feed
}

function gameNumbered(games: ChangeableGame[], number: number): ChangeableGame {
  const game = games.find((each) => each.bracketPositionId === number)
  if (game === undefined) throw new Error(`No game ${number}.`)
  return game
}

function idsWhere(teams: Record<string, TeamResult>, matches: (team: TeamResult) => boolean): string[] {
  return Object.entries(teams)
    .filter(([, team]) => matches(team))
    .map(([id]) => id)
    .sort()
}
