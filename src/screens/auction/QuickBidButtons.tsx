import { amountTyped } from '../amountTyped'
import { quickBids } from './quickBids'

/**
 * The quick buttons under the bid box. Each puts an amount in the box; the
 * player still sends it with Bid or Open. A button that would leave the box
 * as it is cannot be tapped once the lot has a bid, which is how a player at their
 * balance sees there is no more to add.
 */
export function QuickBidButtons(props: {
  opening: boolean
  typed: string
  minimumBid: number
  balance: number
  disabled: boolean
  onPick: (amount: number) => void
}) {
  const inBox = amountTyped(props.typed)

  return (
    <div className="flex gap-2">
      {quickBids(props).map((quick) => {
        const alreadyThere = quick.amount === inBox
        return (
          <button
            key={quick.label}
            type="button"
            disabled={props.disabled || (!props.opening && alreadyThere)}
            className={`min-w-0 flex-1 rounded-lg border px-1 py-2 text-base font-semibold tabular-nums transition active:scale-95 active:bg-sky-500 active:text-slate-950 disabled:opacity-40 ${
              props.opening && alreadyThere ? 'border-sky-400 text-sky-300' : 'border-slate-600 text-slate-100'
            }`}
            onClick={() => props.onPick(quick.amount)}
          >
            {quick.label}
          </button>
        )
      })}
    </div>
  )
}
