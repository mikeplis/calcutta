import { describe, expect, it } from 'vitest'
import { placeholderMessage } from './placeholder'

describe('the placeholder page', () => {
  it('says which app this is and that V2 is on its way', () => {
    expect(placeholderMessage()).toBe('Calcutta V2 is being built.')
  })
})
