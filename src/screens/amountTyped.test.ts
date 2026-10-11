import { describe, expect, it } from 'vitest'
import { amountTyped } from './amountTyped'

describe('the amount typed in a box', () => {
  it('is the number typed', () => {
    expect(amountTyped('12')).toBe(12)
    expect(amountTyped(' 12 ')).toBe(12)
  })

  it('is not a number when the box is empty, so the rules refuse it', () => {
    expect(amountTyped('')).toBeNaN()
    expect(amountTyped('  ')).toBeNaN()
  })

  it('keeps a fraction as typed, so the rules refuse it', () => {
    expect(amountTyped('12.5')).toBe(12.5)
  })
})
