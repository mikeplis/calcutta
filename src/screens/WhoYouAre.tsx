// Who this device is in an auction (ADR 0002). The device is asked, and the
// answer is taken at face value and kept on the device. Nothing here changes
// the auction.

import type { Me, OpenAuction } from '../connection/connection'
import type { Player } from '../rules/auction'
import { Button, Section } from './components/ui'

/** A button for each player. Tapping one makes this device that player. */
export function PlayerChoices(props: { players: Player[]; onThisDevice: OpenAuction }) {
  return (
    <div className="flex flex-col gap-2">
      {props.players.map((player) => (
        <Button
          key={player.id}
          quiet
          className="text-left break-words"
          onClick={() => props.onThisDevice.choosePlayer(player.id)}
        >
          I am {player.name}
        </Button>
      ))}
    </div>
  )
}

/**
 * For a device that is nobody yet: the players already in, to tap your own
 * name, and the choice to watch. The lobby shows it under the join form, and
 * it is the whole of "which one are you?" once the auction has started.
 * `title` and `note` head the list of players.
 */
export function ChooseWhoYouAre(props: { players: Player[]; onThisDevice: OpenAuction; title: string; note: string }) {
  return (
    <>
      {props.players.length > 0 && (
        <Section title={props.title}>
          <p className="text-sm text-slate-400">{props.note}</p>
          <PlayerChoices players={props.players} onThisDevice={props.onThisDevice} />
        </Section>
      )}
      <Section title="Just watching?">
        <p className="text-sm text-slate-400">Spectators see everything and cannot bid.</p>
        <Button quiet onClick={() => props.onThisDevice.watch()}>
          Watch
        </Button>
      </Section>
    </>
  )
}

/**
 * For a device that has answered: who it is, and the way to answer again.
 * `started` is true once the auction has started, when a player's balance is
 * worth showing and a spectator can no longer join.
 */
export function WhoYouAre(props: { me: Me; onThisDevice: OpenAuction; started: boolean }) {
  const { player } = props.me
  const askAgain = player !== null ? `Not ${player.name}? Change who this device is` : null

  return (
    <div className="flex flex-col items-center gap-1 text-center text-slate-300">
      {player !== null ? (
        <p>
          You are in as <strong className="font-semibold text-slate-100">{player.name}</strong>
          {props.started && ` · $${player.balance} left`}
        </p>
      ) : (
        <p>You are watching. Spectators see everything and cannot bid.</p>
      )}
      <button
        type="button"
        className="px-2 py-2 text-sm text-sky-400 underline underline-offset-4 active:text-sky-300"
        onClick={() => props.onThisDevice.chooseAgain()}
      >
        {askAgain ?? (props.started ? 'Are you a player? Choose who this device is' : 'Join or choose a player')}
      </button>
    </div>
  )
}
