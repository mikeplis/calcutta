import { useState } from 'react'
import type { Me } from '../../connection/connection'
import type { Bidding, Player } from '../../rules/auction'
import { Section } from '../components/ui'
import { SoldLotLine } from './SoldLotLine'
import { playerStatuses, type PlayerStatus } from './playerStatus'

const tag = 'shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold'

/** How a status reads next to a player's name. A player who is in and waiting gets no mark. */
function StatusTag(props: { status: PlayerStatus; opening: boolean }) {
  switch (props.status) {
    case 'turn':
      return <span className={`${tag} bg-sky-500 text-slate-950`}>{props.opening ? 'To open' : 'Turn'}</span>
    case 'highBid':
      return <span className={`${tag} bg-emerald-500 text-slate-950`}>High bid</span>
    case 'passed':
      return <span className={`${tag} bg-slate-700 text-slate-200`}>Passed</span>
    case 'cannotBid':
      return <span className={`${tag} bg-slate-700 text-slate-200`}>Can’t bid</span>
    case 'in':
      return null
  }
}

/**
 * Every player in rotation order with their balance and their part in the
 * bidding on the current lot. Tapping a player shows the lots they own and what each cost.
 */
export function PlayerList(props: { tournamentYear: number; players: Player[]; bidding: Bidding; me: Me }) {
  const { bidding, me } = props
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())
  const statuses = playerStatuses(props.players, bidding)

  function toggle(playerId: string) {
    const next = new Set(expanded)
    if (!next.delete(playerId)) next.add(playerId)
    setExpanded(next)
  }

  return (
    <Section title="Players">
      <ul className="flex flex-col divide-y divide-slate-800">
        {props.players.map((player) => {
          const open = expanded.has(player.id)
          return (
            <li key={player.id}>
              <button
                type="button"
                aria-expanded={open}
                className="flex w-full items-center gap-2 rounded-lg py-3 text-left transition active:scale-[0.98] active:bg-slate-800"
                onClick={() => toggle(player.id)}
              >
                <span className={`w-3 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-90' : ''}`}>›</span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-medium break-words">
                    {player.name}
                    {player.id === me.player?.id && <span className="text-slate-400"> (you)</span>}
                  </span>
                  <span className="text-xs text-slate-400">
                    {player.lots.length === 1 ? '1 lot' : `${player.lots.length} lots`}
                  </span>
                </span>
                <StatusTag status={statuses.get(player.id) ?? 'in'} opening={bidding.highBid === null} />
                <span className="w-14 shrink-0 text-right text-lg font-semibold tabular-nums">${player.balance}</span>
              </button>
              {open &&
                (player.lots.length === 0 ? (
                  <p className="pb-3 pl-5 text-sm text-slate-400">No lots yet.</p>
                ) : (
                  <ul className="flex flex-col pb-2 pl-5">
                    {player.lots.map((lot) => (
                      <SoldLotLine key={lot.lotId} tournamentYear={props.tournamentYear} sold={lot} />
                    ))}
                  </ul>
                ))}
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
