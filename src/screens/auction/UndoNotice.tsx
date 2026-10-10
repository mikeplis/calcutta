import { bracketFor, lotName } from '../../bracket/bracket'
import type { Auction } from '../../rules/auction'
import { turnInWords } from './undoWording'

/**
 * Tells every device that the admin undid a bid or pass, and which one, so a
 * screen that has just changed is explained. It shows from the undo until the
 * next bid or pass, and draws nothing otherwise.
 */
export function UndoNotice(props: { details: Auction }) {
  const { details } = props
  const undone = details.lastUndone
  if (undone === null) return null

  const lot = bracketFor(details.tournamentYear)?.lots.find((each) => each.id === undone.action.lotId)
  const lotInWords = lot !== undefined ? lotName(lot) : undone.action.lotId
  const winner = details.players.find((player) => player.id === undone.sale?.playerId)?.name ?? 'the winner'

  return (
    <p role="status" className="rounded-lg border border-amber-700 bg-amber-950 px-3 py-2 text-sm break-words text-amber-100">
      The admin undid {turnInWords(undone.action, details.players)} on {lotInWords}.
      {undone.sale !== null &&
        ` That had sold the lot, so it is back up for bidding and the $${undone.sale.price} is back in ${winner}'s balance.`}
    </p>
  )
}
