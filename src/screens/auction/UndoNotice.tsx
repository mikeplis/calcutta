import { lotNameIn } from '../../bracket/bracket'
import type { Auction } from '../../rules/auction'
import { nameOf } from './names'
import { turnInWords } from './undoWording'

/**
 * Tells every device that the admin undid a bid or pass, and which one, so a
 * screen that has just changed is explained. It shows from the undo until the
 * next bid or pass, and draws nothing otherwise.
 */
export function UndoNotice(props: { auction: Auction }) {
  const { auction } = props
  const undone = auction.lastUndone
  if (undone === null) return null

  const lotInWords = lotNameIn(auction.tournamentYear, undone.action.lotId)
  const winner = nameOf(auction.players, undone.sale?.playerId)

  return (
    <p role="status" className="rounded-lg border border-amber-700 bg-amber-950 px-3 py-2 text-sm break-words text-amber-100">
      The admin undid {turnInWords(undone.action, auction.players)} on {lotInWords}.
      {undone.sale !== null &&
        ` That had sold the lot, so it is back up for bidding and the $${undone.sale.price} is back in ${winner}'s balance.`}
    </p>
  )
}
