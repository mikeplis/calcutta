import type { ReactNode } from 'react'
import { bracketFor, lotName } from '../../bracket/bracket'
import type { SoldLot } from '../../rules/auction'
import { teamNames } from './lotText'

/** One sold lot in a list: its name, its teams and its price. `owner` is shown when the list does not imply it. */
export function SoldLotLine(props: { tournamentYear: number; sold: SoldLot; owner?: ReactNode }) {
  const { sold } = props
  const lot = bracketFor(props.tournamentYear)?.lots.find((each) => each.id === sold.lotId)

  return (
    <li className="flex items-start justify-between gap-3 py-2">
      <div className="flex min-w-0 flex-col">
        <span className="font-medium break-words">{lot !== undefined ? lotName(lot) : sold.lotId}</span>
        {lot !== undefined && <span className="text-sm break-words text-slate-400">{teamNames(lot)}</span>}
      </div>
      <div className="flex max-w-[45%] shrink-0 flex-col items-end text-right">
        <span className="font-semibold tabular-nums">${sold.price}</span>
        {props.owner !== undefined && <span className="text-sm break-words text-slate-300">{props.owner}</span>}
      </div>
    </li>
  )
}
