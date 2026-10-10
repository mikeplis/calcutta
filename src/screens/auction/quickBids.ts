// The quick buttons beside the bid box. No React here, so the amounts can be
// tested as plain numbers.

/** The dollars a quick button adds on a raise, or sets during opening. */
const QUICK_DOLLARS = [1, 5, 10, 25]

/** One quick button: what it says, and what it puts in the bid box. */
export interface QuickBid {
  label: string
  amount: number
}

/** The number in the bid box. An empty box is not a number, and the rules refuse it as one. */
export function amountTyped(typed: string): number {
  return typed.trim() === '' ? Number.NaN : Number(typed)
}

/**
 * The quick buttons for the player whose turn it is, given what is `typed` in
 * the bid box.
 *
 * On a raise each button adds to the bid in the box. During opening each sets
 * the box. No button ever gives more than the player's balance: a raise stops
 * there, and an opening amount above it is offered as the balance instead.
 */
export function quickBids(turn: { opening: boolean; typed: string; minimumBid: number; balance: number }): QuickBid[] {
  const { minimumBid, balance } = turn
  if (turn.opening) {
    const amounts = new Set(QUICK_DOLLARS.map((dollars) => Math.min(dollars, balance)))
    return [...amounts].map((amount) => ({ label: `$${amount}`, amount }))
  }
  const inBox = amountTyped(turn.typed)
  const from = Number.isInteger(inBox) ? inBox : minimumBid
  return QUICK_DOLLARS.map((dollars) => ({
    label: `+$${dollars}`,
    amount: Math.min(Math.max(from + dollars, minimumBid), balance),
  }))
}
