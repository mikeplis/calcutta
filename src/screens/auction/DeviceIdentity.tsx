import type { Me, OpenAuction } from '../../connection/connection'
import type { Player } from '../../rules/auction'
import { PlayerChoices, WhoYouAre } from '../WhoYouAre'

/**
 * Who this device is, at the foot of the auction page, and the way to change
 * it (ADR 0002). Only the device's memory changes.
 *
 * A device that forgets its player is asked "which one are you?" before it
 * sees the auction again. An admin device is never sent there, so it picks
 * from the players here.
 */
export function DeviceIdentity(props: { onThisDevice: OpenAuction; players: Player[]; me: Me }) {
  const { me } = props
  if (me.player !== null || !me.isAdmin) return <WhoYouAre me={me} onThisDevice={props.onThisDevice} started />

  return (
    <div className="flex flex-col gap-2 text-center text-slate-300">
      <p>You are the admin and are not playing on this device.</p>
      <p className="text-sm text-slate-400">If you are one of the players, tap your name.</p>
      <PlayerChoices players={props.players} onThisDevice={props.onThisDevice} />
    </div>
  )
}
