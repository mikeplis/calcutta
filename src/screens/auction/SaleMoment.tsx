import { bracketFor, lotName } from '../../bracket/bracket'
import type { Player, SoldLot } from '../../rules/auction'
import { teamNames } from './lotText'

/** Who won the lot that has just sold, and for how much. */
export function SaleMoment(props: { tournamentYear: number; sale: SoldLot; players: Player[] }) {
  const { sale } = props
  const lot = bracketFor(props.tournamentYear)?.lots.find((each) => each.id === sale.lotId)
  const winner = props.players.find((player) => player.id === sale.playerId)?.name ?? 'Someone'

  return (
    <section
      role="status"
      className="flex flex-col items-center gap-1 rounded-xl border border-emerald-500 bg-emerald-950 p-4 text-center"
    >
      <h2 className="text-sm font-semibold tracking-widest text-emerald-300 uppercase">Sold</h2>
      <p className="text-xl font-semibold break-words">{lot !== undefined ? lotName(lot) : sale.lotId}</p>
      {lot !== undefined && <p className="text-sm break-words text-slate-300">{teamNames(lot)}</p>}
      <p className="mt-2 text-2xl break-words">
        <strong className="font-semibold">{winner}</strong> for{' '}
        <strong className="font-semibold tabular-nums">${sale.price}</strong>
      </p>
    </section>
  )
}
