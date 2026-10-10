import type { Me } from '../../connection/connection'
import type { Bidding, Player } from '../../rules/auction'
import { Section } from '../components/ui'

/** Where the current lot stands: the high bid and who holds it, and whose turn it is. */
export function BiddingStatus(props: { players: Player[]; bidding: Bidding; me: Me }) {
  const { bidding, me } = props
  const nameOf = (playerId: string) => props.players.find((player) => player.id === playerId)?.name ?? 'Someone'
  const myTurn = me.player?.id === bidding.turnPlayerId
  const turnName = nameOf(bidding.turnPlayerId)

  return (
    <Section title="Bidding">
      <dl className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-slate-400">High bid</dt>
          <dd className="min-w-0 text-right break-words">
            {bidding.highBid === null ? (
              <span className="text-slate-400">No bid yet</span>
            ) : (
              <>
                <span className="text-xl font-semibold tabular-nums">${bidding.highBid.amount}</span>{' '}
                <span className="text-slate-300">
                  {bidding.highBid.playerId === me.player?.id ? 'You' : nameOf(bidding.highBid.playerId)}
                </span>
              </>
            )}
          </dd>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-slate-400">{bidding.highBid === null ? 'To open' : 'Turn'}</dt>
          <dd className={`min-w-0 text-right break-words ${myTurn ? 'font-semibold text-sky-400' : ''}`}>
            {myTurn ? 'You' : turnName}
          </dd>
        </div>
      </dl>
    </Section>
  )
}
