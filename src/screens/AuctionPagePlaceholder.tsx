import type { OpenView } from '../connection/connection'
import { Screen, Section } from './components/ui'

/**
 * Stands in for the auction page, which every device moves to at Start.
 * Ticket 07 replaces this with the real page and its bidding.
 */
export function AuctionPagePlaceholder(props: { view: OpenView }) {
  const { auction: details, me } = props.view

  return (
    <Screen title={details.name} subtitle={`The auction has started · ${details.tournamentYear} tournament`}>
      <p className="text-slate-300">
        {me.player !== null ? (
          <>
            You are in as <strong className="font-semibold text-slate-100">{me.player.name}</strong>.
          </>
        ) : me.isAdmin ? (
          'You are the admin and are not playing.'
        ) : (
          'You are watching.'
        )}
      </p>
      <Section title={`Rotation (${details.players.length})`}>
        <ol className="flex flex-col divide-y divide-slate-800">
          {details.players.map((player, index) => (
            <li key={player.id} className="flex items-baseline gap-3 py-2">
              <span className="w-6 text-right text-sm text-slate-500 tabular-nums">{index + 1}</span>
              <span className="min-w-0 flex-1 break-words">{player.name}</span>
              <span className="text-sm text-slate-400 tabular-nums">${player.balance}</span>
              {player.id === me.player?.id && <span className="text-sm text-sky-400">You</span>}
            </li>
          ))}
        </ol>
      </Section>
      <p className="text-sm text-slate-500">Bidding is not built yet.</p>
    </Screen>
  )
}
