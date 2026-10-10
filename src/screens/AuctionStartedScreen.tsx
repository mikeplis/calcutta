import type { OpenAuction, OpenView } from '../connection/connection'
import { Button, Screen, Section } from './components/ui'

/**
 * What a device with no memory of the auction sees once it has started: it is
 * too late to join, so the device says which existing player it is, or watches.
 */
export function AuctionStartedScreen(props: { view: OpenView; auction: OpenAuction; onWatch: () => void }) {
  const { auction: details } = props.view

  return (
    <Screen title={details.name} subtitle="This auction has started, so nobody new can join.">
      <Section title="Which one are you?">
        <p className="text-sm text-slate-400">If you are already in this auction, tap your name to carry on.</p>
        <div className="flex flex-col gap-2">
          {details.players.map((player) => (
            <Button key={player.id} quiet onClick={() => props.auction.choosePlayer(player.id)}>
              {player.name}
            </Button>
          ))}
        </div>
      </Section>
      <Section title="Just watching?">
        <p className="text-sm text-slate-400">You can follow the auction without being a player.</p>
        <Button onClick={props.onWatch}>Watch</Button>
      </Section>
    </Screen>
  )
}
