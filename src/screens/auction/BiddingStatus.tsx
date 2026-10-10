import type { Me } from '../../connection/connection'
import type { Bidding, Player } from '../../rules/auction'

const label = 'text-xs tracking-wide text-slate-400 uppercase'

/**
 * Where the current lot stands: the high bid and who holds it, and whose turn
 * it is. During opening it says who has the right to open.
 */
export function BiddingStatus(props: { players: Player[]; bidding: Bidding; me: Me }) {
  const { bidding, me } = props
  const nameOf = (playerId: string) => props.players.find((player) => player.id === playerId)?.name ?? 'Someone'
  const myTurn = me.player?.id === bidding.turnPlayerId
  const turnName = nameOf(bidding.turnPlayerId)

  return (
    <dl className="flex items-end justify-between gap-4">
      <div className="min-w-0">
        <dt className={label}>High bid</dt>
        <dd className="break-words">
          {bidding.highBid === null ? (
            <span className="text-slate-400">No bid yet</span>
          ) : (
            <>
              <span className="text-2xl leading-none font-semibold tabular-nums">${bidding.highBid.amount}</span>{' '}
              <span className="text-slate-300">
                {bidding.highBid.playerId === me.player?.id ? 'You' : nameOf(bidding.highBid.playerId)}
              </span>
            </>
          )}
        </dd>
      </div>
      <div className="min-w-0 text-right">
        <dt className={label}>{bidding.highBid === null ? 'Right to open' : 'Turn'}</dt>
        <dd className={`break-words ${myTurn ? 'font-semibold text-sky-400' : ''}`}>{myTurn ? 'You' : turnName}</dd>
      </div>
    </dl>
  )
}
