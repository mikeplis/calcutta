// Who this device is in an auction (ADR 0002). The device is asked, and the
// answer is taken at face value and kept on the device. Nothing here changes
// the auction.

import type { Me, OpenAuction, OpenView } from '../connection/connection'
import { Button, Section } from './components/ui'

/**
 * For a device that is nobody yet: the players already in, to tap your own
 * name, and the choice to watch. The lobby shows it under the join form.
 */
export function ChooseWhoYouAre(props: { view: OpenView; auction: OpenAuction }) {
  const { players } = props.view.auction

  return (
    <>
      {players.length > 0 && (
        <Section title="Already joined?">
          <p className="text-sm text-slate-400">
            Tap your name to carry on as yourself on this device. You can be in on a phone and a laptop at once.
          </p>
          <div className="flex flex-col gap-2">
            {players.map((player) => (
              <Button key={player.id} quiet className="text-left break-words" onClick={() => props.auction.choosePlayer(player.id)}>
                I am {player.name}
              </Button>
            ))}
          </div>
        </Section>
      )}
      <Section title="Just watching?">
        <p className="text-sm text-slate-400">Spectators see everything and cannot bid.</p>
        <Button quiet onClick={() => props.auction.watch()}>
          Watch
        </Button>
      </Section>
    </>
  )
}

/** For a device that has answered: who it is, and the way to answer again. */
export function WhoYouAre(props: { me: Me; auction: OpenAuction }) {
  const { player } = props.me

  return (
    <div className="flex flex-col items-center gap-2 text-center text-slate-300">
      {player !== null ? (
        <p>
          You are in as <strong className="font-semibold text-slate-100">{player.name}</strong>.
        </p>
      ) : (
        <p>You are watching. Spectators see everything and cannot bid.</p>
      )}
      <button
        type="button"
        className="px-2 py-2 text-sm text-sky-400 underline underline-offset-4 active:text-sky-300"
        onClick={() => props.auction.chooseAgain()}
      >
        {player !== null ? `Not ${player.name}? Change who this device is` : 'Join or choose a player'}
      </button>
    </div>
  )
}
