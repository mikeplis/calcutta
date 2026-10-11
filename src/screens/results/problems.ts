/**
 * One plain line saying how many problems the results had and what they were,
 * or null when they had none. A problem is a team in the feed that is not in
 * the bracket, a game the feed contradicts itself on, or a correction that
 * names an unknown team or game. Each arrives as a sentence.
 */
export function problemsInWords(errors: readonly string[]): string | null {
  if (errors.length === 0) return null
  return `The results had ${errors.length} ${errors.length === 1 ? 'problem' : 'problems'}. ${errors.join(' ')}`
}
