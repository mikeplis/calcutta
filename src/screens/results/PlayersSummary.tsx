import type { PlayerOutcome } from '../../rules/outcome'
import { Section } from '../components/ui'

/** What each player spent, how many lots they own and the balance they had left, in rotation order. */
export function PlayersSummary(props: { players: PlayerOutcome[] }) {
  return (
    <Section title="Players">
      <table className="w-full text-left">
        <thead className="text-xs tracking-wide text-slate-500 uppercase">
          <tr>
            <th scope="col" className="pb-2 font-medium">
              Player
            </th>
            <th scope="col" className="pb-2 pl-3 text-right font-medium">
              Spent
            </th>
            <th scope="col" className="pb-2 pl-3 text-right font-medium">
              Lots
            </th>
            <th scope="col" className="pb-2 pl-3 text-right font-medium">
              Left
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {props.players.map((player) => (
            <tr key={player.id}>
              <th scope="row" className="py-3 font-normal break-words">
                {player.name}
              </th>
              <td className="py-3 pl-3 text-right tabular-nums">${player.spent}</td>
              <td className="py-3 pl-3 text-right tabular-nums">{player.lots}</td>
              <td className="py-3 pl-3 text-right text-slate-400 tabular-nums">${player.balanceLeft}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-sm text-slate-400">Balance left over counts for nothing.</p>
    </Section>
  )
}
