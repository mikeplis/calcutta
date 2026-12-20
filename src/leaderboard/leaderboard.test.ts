import { describe, expect, it } from 'vitest'
import { bracketFromFeed } from '../../scripts/bracketFromFeed'
import { bracketFor } from '../bracket/bracket'
import { savedFeed, type SavedFeed } from '../results/fixtures/feeds'
import { readFeed, resultsFrom, type Results, type TeamResult } from '../results/results'
import { expandedFeed } from '../testing/expandedFeed'
import { leaderboardFor } from './leaderboard'

function bracket2026() {
  const bracket = bracketFor(2026)
  if (bracket === undefined) throw new Error('The 2026 bracket is missing.')
  return bracket
}

/** The 2026 results at a saved moment of the real feed. */
const at = (moment: SavedFeed) => resultsFrom(bracket2026(), readFeed(savedFeed(moment), bracket2026()))

/** Results typed by hand. A team left out has not played. */
const resultsOf = (teams: Record<string, TeamResult>): Results => ({ teams, errors: [] })
const won = (...roundsWon: number[]): TeamResult => ({ roundsWon, eliminated: false, lostPlayIn: false })
const wonThenLost = (...roundsWon: number[]): TeamResult => ({ roundsWon, eliminated: true, lostPlayIn: false })
const lost = wonThenLost()
const lostPlayIn: TeamResult = { roundsWon: [], eliminated: true, lostPlayIn: true }

/** A complete auction in which each player owns the lots given, with `left` of their balance unspent. */
function auctionOf(owned: Record<string, string[]>, left: Record<string, number> = {}) {
  return {
    players: Object.entries(owned).map(([name, lotIds], index) => ({
      id: `player-${index + 1}`,
      name,
      balance: left[name] ?? 0,
      lots: lotIds.map((lotId) => ({ lotId, playerId: `player-${index + 1}`, price: 1 })),
    })),
  }
}

const board = (owned: Record<string, string[]>, results: Results, left?: Record<string, number>) =>
  leaderboardFor(auctionOf(owned, left), bracket2026(), results)

/** Each player's points by name, in the order the leaderboard lists them. */
const pointsOf = (owned: Record<string, string[]>, results: Results, left?: Record<string, number>) =>
  board(owned, results, left).players.map((player) => `${player.name} ${player.points}`)

describe('points', () => {
  it('are the seed of the team times the round it won', () => {
    // TCU is a 9 seed and Louisville a 6 seed.
    expect(pointsOf({ Dad: ['east-9'], Mike: ['east-6'] }, resultsOf({ tcu: won(1), louisville: won(1) }))).toEqual([
      'Dad 9',
      'Mike 6',
    ])
  })

  it('grow with the round: a 2 seed that wins rounds 1 to 5 has earned 2, 4, 6, 8 and 10', () => {
    expect(pointsOf({ Dad: ['east-2'] }, resultsOf({ uconn: wonThenLost(1, 2, 3, 4, 5) }))).toEqual(['Dad 30'])
  })

  it('are 21 for a 1 seed that wins all six rounds', () => {
    expect(pointsOf({ Dad: ['midwest-1'] }, resultsOf({ michigan: won(1, 2, 3, 4, 5, 6) }))).toEqual(['Dad 21'])
  })

  it('add up across every team in a bundle and every lot a player owns', () => {
    // North Dakota St. 14 and Furman 15 win round 1, Siena 16 loses, Duke 1 wins rounds 1 and 2.
    const results = resultsOf({ 'north-dakota-st': won(1), furman: won(1), siena: lost, duke: won(1, 2) })

    expect(pointsOf({ Dad: ['east-14-15-16', 'east-1'] }, results)).toEqual(['Dad 32'])
  })

  it('are none before any game', () => {
    expect(pointsOf({ Dad: ['east-1', 'west-11'], Mike: ['east-2'] }, at('before-any-game'))).toEqual([
      'Dad 0',
      'Mike 0',
    ])
  })

  it('are none for unspent balance', () => {
    const results = resultsOf({ tcu: won(1) })

    expect(pointsOf({ Dad: ['east-9'], Mike: [] }, results, { Dad: 0, Mike: 100 })).toEqual(['Dad 9', 'Mike 0'])
  })

  it('come from the real feed: after the 2026 tournament', () => {
    // Michigan 1 won six rounds (21). UConn 2 won five (30). Illinois 3 won four (30). Iowa 9 won three (54).
    const owned = { Dad: ['midwest-1'], Mike: ['east-2'], Sue: ['south-3'], Bob: ['south-9'] }

    expect(pointsOf(owned, at('complete'))).toEqual(['Bob 54', 'Mike 30', 'Sue 30', 'Dad 21'])
  })
})

describe('a play-in slot', () => {
  // West 11 is Texas or NC State, and Midwest 16 is UMBC or Howard.
  it('earns nothing for the play-in game itself', () => {
    const results = resultsOf({ texas: won(), 'north-carolina-st': lostPlayIn })

    expect(pointsOf({ Dad: ['west-11'] }, results)).toEqual(['Dad 0'])
  })

  it('scores as the team that won the play-in game', () => {
    const results = resultsOf({ texas: won(1, 2), 'north-carolina-st': lostPlayIn })

    expect(pointsOf({ Dad: ['west-11'] }, results)).toEqual(['Dad 33'])
  })

  it('scores as the second of its teams when that is the one that won', () => {
    const results = resultsOf({ umbc: lostPlayIn, howard: won(1) })

    expect(pointsOf({ Dad: ['midwest-14-15-16'] }, results)).toEqual(['Dad 16'])
  })

  it('scores from the real feed: Texas won the play-in and two rounds as an 11 seed', () => {
    expect(pointsOf({ Dad: ['west-11'] }, at('complete'))).toEqual(['Dad 33'])
  })
})

describe('ranks', () => {
  /** Each player as "rank name", with "=" after the rank of a tied player. */
  const ranksOf = (owned: Record<string, string[]>, results: Results) =>
    board(owned, results).players.map((player) => `${player.rank}${player.tied ? '=' : ''} ${player.name}`)

  it('go by points, the most first', () => {
    // 9, 6 and 12 points.
    const results = resultsOf({ tcu: won(1), louisville: won(1), 'high-point': won(1) })

    expect(ranksOf({ Dad: ['east-9'], Mike: ['east-6'], Sue: ['west-12-13'] }, results)).toEqual([
      '1 Sue',
      '2 Dad',
      '3 Mike',
    ])
  })

  it('are shared by players with equal points, and the next rank is skipped', () => {
    // Michigan St. 3 wins two rounds for 9, which is what TCU 9 earns for one.
    const results = resultsOf({ tcu: won(1), 'michigan-st': won(1, 2), louisville: won(1), 'high-point': won(1) })
    const owned = { Dad: ['east-9'], Mike: ['east-6'], Sue: ['west-12-13'], Bob: ['east-3'] }

    expect(ranksOf(owned, results)).toEqual(['1 Sue', '2= Dad', '2= Bob', '4 Mike'])
  })

  it('are all first and tied before any game, in rotation order', () => {
    expect(ranksOf({ Dad: ['east-9'], Mike: ['east-6'], Sue: [] }, at('before-any-game'))).toEqual([
      '1= Dad',
      '1= Mike',
      '1= Sue',
    ])
  })

  it('are not tied for a player alone on their points', () => {
    expect(ranksOf({ Dad: ['east-9'] }, at('before-any-game'))).toEqual(['1 Dad'])
  })
})

describe("a player's teams", () => {
  /** Each of the first player's teams as "seed name: points status". */
  const teamsOf = (lotIds: string[], results: Results) =>
    board({ Dad: lotIds }, results).players[0].teams.map(
      (team) =>
        `${team.seed} ${team.teams.map((each) => each.name).join(' or ')}: ${team.points} ${team.status}`,
    )

  it('are every team of every lot they own, with the points each has earned', () => {
    const results = resultsOf({ 'north-dakota-st': won(1), furman: lost, duke: won(1, 2) })

    expect(teamsOf(['east-14-15-16', 'east-1'], results)).toEqual([
      '14 North Dakota St.: 14 alive',
      '15 Furman: 0 eliminated',
      '16 Siena: 0 notYetPlayed',
      '1 Duke: 3 alive',
    ])
  })

  it('say which rounds each team won and which lot it came in', () => {
    const results = resultsOf({ duke: won(1, 2) })

    expect(board({ Dad: ['east-1'] }, results).players[0].teams).toMatchObject([
      { lotId: 'east-1', roundsWon: [1, 2] },
    ])
  })

  it('are none for a player who bought nothing', () => {
    expect(board({ Dad: [] }, at('complete')).players[0].teams).toEqual([])
  })

  describe('status', () => {
    it('is not yet played for every team before any game, never eliminated', () => {
      const everyLot = bracket2026().lots.map((lot) => lot.id)
      const statuses = board({ Dad: everyLot }, at('before-any-game')).players[0].teams.map((team) => team.status)

      expect(statuses).toHaveLength(64)
      expect(new Set(statuses)).toEqual(new Set(['notYetPlayed']))
    })

    it('is alive for a team that has won and not lost', () => {
      expect(teamsOf(['east-9'], resultsOf({ tcu: won(1) }))).toEqual(['9 TCU: 9 alive'])
    })

    it('is eliminated for a team that lost its first game', () => {
      expect(teamsOf(['east-9'], resultsOf({ tcu: lost }))).toEqual(['9 TCU: 0 eliminated'])
    })

    it('is eliminated for a team that won and then lost, which keeps its points', () => {
      expect(teamsOf(['east-9'], resultsOf({ tcu: wonThenLost(1) }))).toEqual(['9 TCU: 9 eliminated'])
    })

    it('is alive for the team that won the tournament', () => {
      expect(teamsOf(['midwest-1'], at('complete'))).toEqual(['1 Michigan: 21 alive'])
    })

    it('reads from the real feed part way through round 2', () => {
      // TCU won round 1 and lost in round 2. Duke has won both. Ohio St. lost in round 1.
      expect(teamsOf(['east-9', 'east-1', 'east-8'], at('mid-round2-live'))).toEqual([
        '9 TCU: 9 eliminated',
        '1 Duke: 3 alive',
        '8 Ohio St.: 0 eliminated',
      ])
    })
  })

  describe('in a play-in slot', () => {
    it('are both of its teams, not yet played, until the play-in game is decided', () => {
      expect(teamsOf(['west-11'], at('before-any-game'))).toEqual(['11 Texas or NC State: 0 notYetPlayed'])
    })

    it('are the winner of the play-in game alone, not yet played until it plays in round 1', () => {
      // In the saved feed Howard has beaten UMBC.
      expect(teamsOf(['midwest-14-15-16'], at('during-play-in'))).toEqual([
        '14 Wright St.: 0 notYetPlayed',
        '15 Tennessee St.: 0 notYetPlayed',
        '16 Howard: 0 notYetPlayed',
      ])
    })

    it('name the loser of the play-in game as eliminated', () => {
      const slot = board({ Dad: ['midwest-14-15-16'] }, at('during-play-in')).players[0].teams[2]

      expect(slot.lostPlayIn?.name).toBe('UMBC')
    })

    it('name no play-in loser for an ordinary team or an undecided slot', () => {
      const teams = board({ Dad: ['east-1', 'west-11'] }, at('before-any-game')).players[0].teams

      expect(teams.map((team) => team.lostPlayIn)).toEqual([null, null])
    })

    it('carry on as the winner: alive with its wins, then eliminated when it loses', () => {
      expect(teamsOf(['west-11'], at('mid-round2-live'))).toEqual(['11 Texas: 33 alive'])
      expect(teamsOf(['west-11'], at('complete'))).toEqual(['11 Texas: 33 eliminated'])
    })
  })
})

describe('the teams still alive', () => {
  /** Each team still alive as "seed name (owner)". */
  const aliveOf = (owned: Record<string, string[]>, results: Results) =>
    board(owned, results).stillAlive.map(
      (alive) =>
        `${alive.seed} ${alive.teams.map((team) => team.name).join(' or ')} (${alive.owner?.name ?? 'nobody'})`,
    )

  it('are all 64 places in the bracket before any game', () => {
    expect(aliveOf({ Dad: ['east-1'] }, at('before-any-game'))).toHaveLength(64)
  })

  it('are listed by seed, with their owners', () => {
    // The 2026 semi-finalists were Michigan 1, Arizona 1, UConn 2 and Illinois 3. Here they have yet to meet.
    const results = resultsOf({
      ...at('complete').teams,
      michigan: won(1, 2, 3, 4),
      arizona: won(1, 2, 3, 4),
      uconn: won(1, 2, 3, 4),
      illinois: won(1, 2, 3, 4),
    })
    const owned = { Dad: ['south-3', 'east-2'], Mike: ['west-1'], Sue: ['midwest-1'] }

    expect(aliveOf(owned, results)).toEqual(['1 Arizona (Mike)', '1 Michigan (Sue)', '2 UConn (Dad)', '3 Illinois (Dad)'])
  })

  it('leave out a team once it loses', () => {
    const alive = aliveOf({ Dad: ['east-9', 'east-1'] }, at('mid-round2-live'))

    expect(alive).toContain('1 Duke (Dad)')
    expect(alive).not.toContain('9 TCU (Dad)')
    // 32 teams won round 1, and round 2 has 5 games final.
    expect(alive).toHaveLength(27)
  })

  it('include a team that has not played yet', () => {
    expect(aliveOf({ Dad: ['east-1'] }, at('mid-round1-live'))).toContain('1 Duke (Dad)')
  })

  it('show an undecided play-in slot as both of its teams, and a decided one as its winner', () => {
    // Howard has beaten UMBC, and Miami (Ohio) and SMU have yet to play.
    const alive = aliveOf({ Dad: ['midwest-11', 'midwest-14-15-16'] }, at('during-play-in'))

    expect(alive).toContain('11 Miami (Ohio) or SMU (Dad)')
    expect(alive).toContain('16 Howard (Dad)')
    expect(alive.filter((line) => line.includes('UMBC'))).toEqual([])
  })

  it('include a team nobody owns, with no owner', () => {
    // The auction ran out of money before the last lot, Midwest 1.
    expect(aliveOf({ Dad: ['east-1'] }, at('complete'))).toEqual(['1 Michigan (nobody)'])
  })

  it('are the champion alone once the tournament has a winner', () => {
    expect(aliveOf({ Dad: ['midwest-1'], Mike: ['east-2'] }, at('complete'))).toEqual(['1 Michigan (Dad)'])
  })
})

describe('the champion owner', () => {
  const championOf = (owned: Record<string, string[]>, results: Results) => board(owned, results).champion

  it('is nobody while the tournament has no winner', () => {
    expect(championOf({ Dad: ['midwest-1'] }, at('before-any-game'))).toBeNull()
    expect(championOf({ Dad: ['midwest-1'] }, at('mid-round2-live'))).toBeNull()
    // Both finalists have won round 5 and the championship game is to come.
    expect(championOf({ Dad: ['midwest-1'] }, resultsOf({ michigan: won(1, 2, 3, 4, 5) }))).toBeNull()
  })

  it('is the player who owns the team that won the championship game', () => {
    const champion = championOf({ Dad: ['east-2'], Mike: ['midwest-1'] }, at('complete'))

    expect(champion?.team.name).toBe('Michigan')
    expect(champion?.owner).toEqual({ id: 'player-2', name: 'Mike' })
  })

  it('need not be the player at the top of the leaderboard', () => {
    // Iowa 9 won three rounds for 54. Michigan 1 won all six for 21.
    const leaderboard = board({ Dad: ['south-9'], Mike: ['midwest-1'] }, at('complete'))

    expect(leaderboard.players[0].name).toBe('Dad')
    expect(leaderboard.champion?.owner?.name).toBe('Mike')
  })

  it('is the owner of a play-in slot whose team won the tournament', () => {
    const results = resultsOf({ texas: won(1, 2, 3, 4, 5, 6), 'north-carolina-st': lostPlayIn })
    const champion = championOf({ Dad: ['west-11'] }, results)

    expect(champion?.team.name).toBe('Texas')
    expect(champion?.owner?.name).toBe('Dad')
  })

  it('is nobody when the team that won went unsold, and the team is still named', () => {
    const champion = championOf({ Dad: ['east-2'] }, at('complete'))

    expect(champion?.team.name).toBe('Michigan')
    expect(champion?.owner).toBeNull()
  })
})

describe('a lot the bracket does not have', () => {
  it('earns nothing and lists no teams', () => {
    const leaderboard = board({ Dad: ['north-1'] }, at('complete'))

    expect(leaderboard.players).toMatchObject([{ name: 'Dad', points: 0, teams: [] }])
  })
})

describe('a field of 76, imported and scored from one feed', () => {
  const owned = { Dad: ['midwest-1'], Mike: ['west-12-13'], Sue: ['east-14-15-16'], Bob: ['west-11'] }

  const boardOf = (feed: ReturnType<typeof expandedFeed>) => {
    const bracket = bracketFromFeed(feed.championships[0], () => 'Test')
    return leaderboardFor(auctionOf(owned), bracket, resultsFrom(bracket, readFeed(feed, bracket)))
  }

  const teamsOf = (feed: ReturnType<typeof expandedFeed>, name: string) =>
    boardOf(feed)
      .players.find((player) => player.name === name)
      ?.teams.map(
        (team) => `${team.seed} ${team.teams.map((each) => each.name).join(' or ')}: ${team.points} ${team.status}`,
      )

  const withoutResultsAfter = (lastGame: number) => {
    const feed = expandedFeed()
    for (const game of feed.championships[0].games) {
      if (game.bracketPositionId > lastGame) for (const team of game.teams) team.isWinner = false
    }
    return feed
  }

  it('shows both teams of each play-in slot in a bundle before any game', () => {
    const feed = expandedFeed('before-any-game')

    expect(teamsOf(feed, 'Mike')).toEqual([
      '12 Test Team 110 or High Point: 0 notYetPlayed',
      '13 Hawaii: 0 notYetPlayed',
    ])
    expect(teamsOf(feed, 'Sue')).toEqual([
      '14 North Dakota St.: 0 notYetPlayed',
      '15 Test Team 107 or Furman: 0 notYetPlayed',
      '16 Test Team 105 or Siena: 0 notYetPlayed',
    ])
    expect(boardOf(feed).stillAlive).toHaveLength(64)
  })

  it('puts each of the 12 play-in winners in place of its pair for no points', () => {
    const board = boardOf(withoutResultsAfter(112))

    const slots = board.stillAlive
      .filter((slot) => slot.lostPlayIn !== null)
      .map((slot) => `${slot.teams.map((team) => team.name).join(' or ')} over ${slot.lostPlayIn?.name}`)
    expect(slots.sort()).toEqual([
      'Akron over Test Team 112',
      'Furman over Test Team 107',
      'High Point over Test Team 110',
      'Howard over UMBC',
      'Idaho over Test Team 108',
      'Long Island over Test Team 106',
      'McNeese over Test Team 111',
      'Miami (Ohio) over SMU',
      'Northern Iowa over Test Team 109',
      'Prairie View A&M over Lehigh',
      'Siena over Test Team 105',
      'Texas over NC State',
    ])
    expect(board.stillAlive).toHaveLength(64)
    expect(new Set(board.stillAlive.map((team) => `${team.points} ${team.status}`))).toEqual(
      new Set(['0 notYetPlayed']),
    )
  })

  it('gives a play-in winner its seed for its first win after the play-in game', () => {
    expect(teamsOf(withoutResultsAfter(218), 'Mike')).toEqual(['12 High Point: 0 notYetPlayed', '13 Hawaii: 0 notYetPlayed'])
    expect(teamsOf(withoutResultsAfter(219), 'Mike')).toEqual(['12 High Point: 12 alive', '13 Hawaii: 0 notYetPlayed'])
  })

  it('ends with the points worked out by hand and the champion’s owner', () => {
    const board = boardOf(expandedFeed())

    expect(board.players).toMatchObject([
      { rank: 1, name: 'Bob', points: 11 * (1 + 2) },
      { rank: 2, name: 'Dad', points: 1 + 2 + 3 + 4 + 5 + 6 },
      { rank: 3, name: 'Mike', points: 12 },
      { rank: 4, name: 'Sue', points: 0 },
    ])
    expect(board.champion?.team.name).toBe('Michigan')
    expect(board.champion?.owner?.name).toBe('Dad')
  })
})
