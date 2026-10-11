import { describe, expect, it } from 'vitest'
import { relayPath } from './relay'

describe('where the app asks the relay for a year', () => {
  it('is the same path every time, so a cache in between may answer', () => {
    expect(relayPath(2026)).toBe('/api/bracket-feed/2026')
    expect(relayPath(2026)).toBe(relayPath(2026))
  })

  it('is a path no cache has seen when the answer must be fresh', () => {
    expect(relayPath(2026, { freshAt: 1_770_000_000_000 })).toBe('/api/bracket-feed/2026?fresh=1770000000000')
    expect(relayPath(2026, { freshAt: 1_770_000_000_001 })).not.toBe(relayPath(2026, { freshAt: 1_770_000_000_000 }))
  })
})
