import { bracketFor } from '../bracket/bracket'
import type { OpenAuction, OpenView } from '../connection/connection'
import { auctionOutcome } from '../rules/outcome'
import { UndoControl } from './auction/UndoControl'
import { Screen } from './components/ui'
import { LotsTable } from './results/LotsTable'
import { PlayersSummary } from './results/PlayersSummary'
import { Standings } from './results/Standings'
import { StartAnotherAuction } from './results/StartAnotherAuction'

/**
 * The results page: what every device shows once the auction is complete,
 * whoever it is. It is drawn only while the stage is `complete`, so if the
 * admin undoes the completing sale every device is back on the auction page.
 *
 * The page is a column of sections, each a component in `./results` that
 * draws one thing. A new section is one more line below.
 */
export function AuctionCompleteScreen(props: { view: OpenView; auction: OpenAuction }) {
  const { auction: details, me } = props.view
  const bracket = bracketFor(details.tournamentYear)
  const bracketLots = bracket?.lots ?? []
  // Without a bracket for the year there is nothing to say was left unsold.
  const lotIds = bracketLots.length > 0 ? bracketLots.map((lot) => lot.id) : details.sold.map((sold) => sold.lotId)
  const outcome = auctionOutcome(details, lotIds)

  return (
    <Screen title={details.name} subtitle={`${details.tournamentYear} tournament · The auction is complete`}>
      {/* Admin devices only. It takes back the turn that sold the last lot. */}
      <UndoControl auction={props.auction} details={details} me={me} />
      {/* Without a bracket for the year there are no teams to score. */}
      {bracket !== undefined && <Standings auction={details} bracket={bracket} />}
      <PlayersSummary players={outcome.players} />
      <LotsTable lots={outcome.lots} bracketLots={bracketLots} />
      {me.isAdmin && <StartAnotherAuction />}
    </Screen>
  )
}
