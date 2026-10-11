import { bracketFor } from '../../bracket/bracket'
import type { OpenAuction, OpenView } from '../../connection/connection'
import { Links } from '../components/Links'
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
 * above the fold. The player list and the history follow below, and the
 * admin's links come last.
 */
export function AuctionPage(props: { view: OpenView; onThisDevice: OpenAuction }) {
  const { onThisDevice } = props
  const { auction, me } = props.view
  const { bidding, players, tournamentYear } = auction
  const sale = useSaleMoment(auction.sold)
  const myTurn = bidding !== null && me.player?.id === bidding.turnPlayerId
  // Every bid, pass and sale adds to the history, so no two turns share a length.
  useTurnSound(myTurn ? String(auction.history.length) : null)
  // There is always a lot up while the stage is `bidding`.
  if (bidding === null) return null

  const lotCount = bracketFor(tournamentYear)?.lots.length
  const lotNumber = auction.sold.length + 1

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-3 px-4 py-3">
      <header className="flex items-baseline justify-between gap-3">
        <h1 className="min-w-0 text-lg font-semibold break-words">{auction.name}</h1>
        {lotCount !== undefined && (
          <p className="shrink-0 text-sm text-slate-400 tabular-nums">
            Lot {lotNumber} of {lotCount} · {lotCount - auction.sold.length} left
          </p>
        )}
      </header>
      <UndoNotice auction={auction} />
      {sale !== null ? (
        // A sale holds the page for a moment. The next lot and its controls wait behind it.
        <SaleMoment tournamentYear={tournamentYear} sale={sale} players={players} />
      ) : (
        <>
          <section className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <CurrentLot tournamentYear={tournamentYear} lotId={bidding.lotId} />
            <div className="border-t border-slate-800 pt-3">
              <BiddingStatus players={players} bidding={bidding} me={me} />
            </div>
          </section>
          <TurnControls onThisDevice={onThisDevice} players={players} bidding={bidding} me={me} />
        </>
      )}
      <UndoControl onThisDevice={onThisDevice} auction={auction} me={me} />
      <PlayerList tournamentYear={tournamentYear} players={players} bidding={bidding} me={me} />
      <SoldLots tournamentYear={tournamentYear} sold={auction.sold} players={players} me={me} />
      <ActionHistory auction={auction} />
      {/* Admin devices only, folded, and at the foot so it never pushes the bid controls down. */}
      <Links auctionId={onThisDevice.auctionId} me={me} folded />
      <DeviceIdentity onThisDevice={onThisDevice} players={players} me={me} />
    </main>
  )
}
