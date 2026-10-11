import { describe, expect, it } from 'vitest'
import { problemsInWords } from './problems'

describe('the line that reports problems in the results', () => {
  it('is not drawn when the results had none', () => {
    expect(problemsInWords([])).toBeNull()
  })

  it('says there was one and what it was', () => {
    expect(problemsInWords(['The feed has a team "connecticut" that is not in the 2026 bracket.'])).toBe(
      'The results had 1 problem. The feed has a team "connecticut" that is not in the 2026 bracket.',
    )
  })

  it('says how many there were and what each was, in the order they were found', () => {
    expect(
      problemsInWords([
        'The feed has a team "connecticut" that is not in the 2026 bracket.',
        'There is a correction for game "9", which is not a game number.',
      ]),
    ).toBe(
      'The results had 2 problems. The feed has a team "connecticut" that is not in the 2026 bracket. There is a correction for game "9", which is not a game number.',
    )
  })
})
