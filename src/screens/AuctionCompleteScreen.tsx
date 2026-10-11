import { bracketFor } from '../bracket/bracket'
import type { OpenAuction, OpenView } from '../connection/connection'
import { auctionOutcome } from '../rules/outcome'
import { UndoControl } from './auction/UndoControl'
import { Links } from './components/Links'
import { Screen } from './components/ui'
import { LotsTable } from './results/LotsTable'
import { PlayersSummary } from './results/PlayersSummary'
import { StartAnotherAuction } from './results/StartAnotherAuction'
import { TournamentSections } from './results/TournamentSections'

/**
 * The results page: what every device shows once the auction is complete,
 * whoever it is. It is drawn only while the stage is `complete`, so if the
 * admin undoes the completing sale every device is back on the auction page.
 *
 * The page is a column of sections, each a component in `./results` that
 * draws one thing. A new section is one more line below.
 */
export function AuctionCompleteScreen(props: { view: OpenView; onThisDevice: OpenAuction }) {
  const { auction, me } = props.view
  const bracket = bracketFor(auction.tournamentYear)
  const bracketLots = bracket?.lots ?? []
  // Without a bracket for the year there is nothing to say was left unsold.
  const lotIds = bracketLots.length > 0 ? bracketLots.map((lot) => lot.id) : auction.sold.map((sold) => sold.lotId)
  const outcome = auctionOutcome(auction, lotIds)

  return (
    <Screen title={auction.name} subtitle={`${auction.tournamentYear} tournament · The auction is complete`}>
      {/* Admin devices only. It takes back the turn that sold the last lot. */}
      <UndoControl onThisDevice={props.onThisDevice} auction={auction} me={me} />
      {/* Without a bracket for the year there are no teams to earn points. */}
      {bracket !== undefined && <TournamentSections auction={auction} bracket={bracket} />}
      <PlayersSummary players={outcome.players} />
      <LotsTable lots={outcome.lots} tournamentYear={auction.tournamentYear} />
      {/* Admin devices only: the way to get the admin link back after Start. */}
      <Links auctionId={props.onThisDevice.auctionId} me={me} folded />
      {me.isAdmin && <StartAnotherAuction />}
    </Screen>
  )
}
