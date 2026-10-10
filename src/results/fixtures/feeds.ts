// The saved copies of the NCAA bracket feed, for tests. README.md in this
// directory says where each came from and which are genuine.

import { readFileSync } from 'node:fs'

export type SavedFeed = 'before-any-game' | 'during-play-in' | 'mid-round1-live' | 'mid-round2-live' | 'complete'

/** The relay's response for the 2026 tournament at one saved moment. */
export function savedFeed(moment: SavedFeed): unknown {
  return JSON.parse(readFileSync(new URL(`./feed-2026-${moment}.json`, import.meta.url), 'utf8'))
}
