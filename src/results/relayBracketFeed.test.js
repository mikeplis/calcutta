import { describe, expect, it } from 'vitest'
import { relayBracketFeed } from '../../functions/relay.js'
import { savedFeed } from './fixtures/feeds'

function sourcesWith({ proxy, ncaa }) {
  return async (url) =>
    new URL(url).hostname === 'ncaa-api.henrygd.me' ? Response.json(proxy) : Response.json({ data: ncaa })
}

function scheduleWithoutTeams() {
  const feed = savedFeed('before-any-game')
  for (const game of feed.championships[0].games) game.teams = []
  return feed
}

describe('which source the relay answers from', () => {
  it('passes over a source that lists the games with no teams in them', async () => {
    const answer = await relayBracketFeed(
      2026,
      sourcesWith({ proxy: scheduleWithoutTeams(), ncaa: savedFeed('complete') }),
    )
    expect(answer).toEqual({ status: 200, body: savedFeed('complete') })
  })

  it('has no bracket for the year when no source has teams', async () => {
    const answer = await relayBracketFeed(
      2026,
      sourcesWith({ proxy: scheduleWithoutTeams(), ncaa: scheduleWithoutTeams() }),
    )
    expect(answer.status).toBe(404)
  })

  it('uses a bracket whose later rounds have no teams yet', async () => {
    const answer = await relayBracketFeed(
      2026,
      sourcesWith({ proxy: savedFeed('before-any-game'), ncaa: savedFeed('complete') }),
    )
    expect(answer).toEqual({ status: 200, body: savedFeed('before-any-game') })
  })
})
