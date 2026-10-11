/**
 * The number typed in a box that takes a whole number of dollars. An empty box
 * is not a number, and the rules refuse it as one.
 */
export function amountTyped(typed: string): number {
  return typed.trim() === '' ? Number.NaN : Number(typed)
}
