import { useEffect, useState } from 'react'
import type { SoldLot } from '../../rules/auction'

/** How long a sale stays on the page before the next lot takes its place. */
const SALE_MOMENT_MS = 2000

/**
 * The lot that has just sold, for about two seconds after this device sees
 * the sale, and null the rest of the time. A device that opens the page after
 * a sale is shown no moment for it.
 */
export function useSaleMoment(sold: readonly SoldLot[]): SoldLot | null {
  const [seen, setSeen] = useState(sold.length)
  const [moment, setMoment] = useState<SoldLot | null>(null)

  // Fewer sold lots than before means a sale was taken back, and there is nothing to announce.
  if (sold.length !== seen) {
    setSeen(sold.length)
    setMoment(sold.length > seen ? (sold.at(-1) ?? null) : null)
  }

  useEffect(() => {
    if (moment === null) return
    const timer = window.setTimeout(() => setMoment(null), SALE_MOMENT_MS)
    return () => window.clearTimeout(timer)
  }, [moment])

  return moment
}
