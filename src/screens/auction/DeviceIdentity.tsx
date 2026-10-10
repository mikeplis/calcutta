import type { Me, OpenAuction } from '../../connection/connection'
import type { Player } from '../../rules/auction'
import { Button } from '../components/ui'

const link = 'px-2 py-2 text-sm text-sky-400 underline underline-offset-4 active:text-sky-300'

/**
 * Who this device is, at the foot of the auction page, and the way to change
 * it (ADR 0002). Only the device's memory changes.
 *
 * A device that forgets its player is asked "which one are you?" before it
 * sees the auction again. An admin device is never sent there, so it picks
 * from the players here.
 */
export function DeviceIdentity(props: { auction: OpenAuction; players: Player[]; me: Me }) {
  const { me } = props

  if (me.player !== null) {
    return (
      <div className="flex flex-col items-center gap-1 text-center text-slate-300">
        <p>
          You are in as <strong className="font-semibold text-slate-100">{me.player.name}</strong> · $
          {me.player.balance} left
        </p>
        <button type="button" className={link} onClick={() => props.auction.chooseAgain()}>
          Not {me.player.name}? Change who this device is
        </button>
      </div>
    )
  }

  if (!me.isAdmin) {
    return (
      <div className="flex flex-col items-center gap-1 text-center text-slate-300">
        <p>You are watching. Spectators see everything and cannot bid.</p>
        <button type="button" className={link} onClick={() => props.auction.chooseAgain()}>
          Are you a player? Choose who this device is
        </button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2 text-center text-slate-300">
      <p>You are the admin and are not playing on this device.</p>
      <p className="text-sm text-slate-400">If you are one of the players, tap your name.</p>
      {props.players.map((player) => (
        <Button key={player.id} quiet className="break-words" onClick={() => props.auction.choosePlayer(player.id)}>
          I am {player.name}
        </Button>
      ))}
    </div>
  )
}
