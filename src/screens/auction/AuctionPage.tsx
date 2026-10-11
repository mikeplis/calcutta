import { bracketFor } from '../../bracket/bracket'
import type { OpenAuction, OpenView } from '../../connection/connection'
import { ActionHistory } from './ActionHistory'
import { BiddingStatus } from './BiddingStatus'
import { CurrentLot } from './CurrentLot'
import { DeviceIdentity } from './DeviceIdentity'
import { PlayerList } from './PlayerList'
import { SaleMoment } from './SaleMoment'
import { SoldLots } from './SoldLots'
import { TurnControls } from './TurnControls'
import { UndoControl } from './UndoControl'
import { UndoNotice } from './UndoNotice'
import { useSaleMoment } from './useSaleMoment'
import { useTurnSound } from './turnSound'

/**
 * What every device shows while lots are being sold. Each part below is a
 * component in a file of its own in this folder, and draws one thing from the
 * auction as it stands.
 *
 * The page is laid out for a phone held upright, tighter than the other
 * screens, so the current lot, the high bid and the bid controls all sit
 * above the fold. The player list and the history follow below.
 */
export function AuctionPage(props: { view: OpenView; auction: OpenAuction }) {
  const { auction: details, me } = props.view
  const { bidding } = details
  const sale = useSaleMoment(details.sold)
  const myTurn = bidding !== null && me.player?.id === bidding.turnPlayerId
  // Every bid, pass and sale adds to the history, so no two turns share a length.
  useTurnSound(myTurn ? String(details.history.length) : null)
  // There is always a lot up while the stage is `bidding`.
  if (bidding === null) return null

  const lotCount = bracketFor(details.tournamentYear)?.lots.length
  const lotNumber = details.sold.length + 1

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-3 px-4 py-3">
      <header className="flex items-baseline justify-between gap-3">
        <h1 className="min-w-0 text-lg font-semibold break-words">{details.name}</h1>
        {lotCount !== undefined && (
          <p className="shrink-0 text-sm text-slate-400 tabular-nums">
            Lot {lotNumber} of {lotCount} · {lotCount - details.sold.length} left
          </p>
        )}
      </header>
      <UndoNotice details={details} />
      {sale !== null ? (
        // A sale holds the page for a moment. The next lot and its controls wait behind it.
        <SaleMoment tournamentYear={details.tournamentYear} sale={sale} players={details.players} />
      ) : (
        <>
          <section className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <CurrentLot tournamentYear={details.tournamentYear} lotId={bidding.lotId} />
            <div className="border-t border-slate-800 pt-3">
              <BiddingStatus players={details.players} bidding={bidding} me={me} />
            </div>
          </section>
          <TurnControls auction={props.auction} players={details.players} bidding={bidding} me={me} />
        </>
      )}
      <UndoControl auction={props.auction} details={details} me={me} />
      <PlayerList tournamentYear={details.tournamentYear} players={details.players} bidding={bidding} me={me} />
      <SoldLots tournamentYear={details.tournamentYear} sold={details.sold} players={details.players} me={me} />
      <ActionHistory auction={details} />
      <DeviceIdentity auction={props.auction} players={details.players} me={me} />
    </main>
  )
}
