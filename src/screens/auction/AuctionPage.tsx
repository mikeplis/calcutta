import type { OpenAuction, OpenView } from '../../connection/connection'
import { Screen } from '../components/ui'
import { ActionHistory } from './ActionHistory'
import { BiddingStatus } from './BiddingStatus'
import { CurrentLot } from './CurrentLot'
import { DeviceIdentity } from './DeviceIdentity'
import { TurnControls } from './TurnControls'
import { UndoControl } from './UndoControl'
import { UndoNotice } from './UndoNotice'

/**
 * What every device shows while lots are being sold. Each part below is a
 * component in a file of its own in this folder, and draws one thing from the
 * auction as it stands.
 */
export function AuctionPage(props: { view: OpenView; auction: OpenAuction }) {
  const { auction: details, me } = props.view
  const { bidding } = details
  // There is always a lot up while the stage is `bidding`.
  if (bidding === null) return null

  return (
    <Screen title={details.name} subtitle={`${details.tournamentYear} tournament`}>
      <UndoNotice details={details} />
      <CurrentLot tournamentYear={details.tournamentYear} lotId={bidding.lotId} />
      <BiddingStatus players={details.players} bidding={bidding} me={me} />
      <TurnControls auction={props.auction} players={details.players} bidding={bidding} me={me} />
      <UndoControl auction={props.auction} details={details} me={me} />
      <ActionHistory auction={details} />
      <DeviceIdentity auction={props.auction} players={details.players} me={me} />
    </Screen>
  )
}
