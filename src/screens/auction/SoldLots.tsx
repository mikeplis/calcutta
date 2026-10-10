import type { Me } from '../../connection/connection'
import type { Player, SoldLot } from '../../rules/auction'
import { Section } from '../components/ui'
import { SoldLotLine } from './SoldLotLine'

/** The history: every lot sold so far with its owner and price, the most recent first. */
export function SoldLots(props: { tournamentYear: number; sold: SoldLot[]; players: Player[]; me: Me }) {
  const ownerOf = (playerId: string) =>
    playerId === props.me.player?.id
      ? 'You'
      : (props.players.find((player) => player.id === playerId)?.name ?? 'Someone')

  return (
    <Section title={`Sold lots (${props.sold.length})`}>
      {props.sold.length === 0 ? (
        <p className="text-slate-400">No lot has sold yet.</p>
      ) : (
        <ol className="flex flex-col divide-y divide-slate-800">
          {props.sold.toReversed().map((sold) => (
            <SoldLotLine
              key={sold.lotId}
              tournamentYear={props.tournamentYear}
              sold={sold}
              owner={ownerOf(sold.playerId)}
            />
          ))}
        </ol>
      )}
    </Section>
  )
}
