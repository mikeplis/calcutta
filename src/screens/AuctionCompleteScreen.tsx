import type { OpenAuction, OpenView } from '../connection/connection'
import { UndoControl } from './auction/UndoControl'
import { Screen } from './components/ui'

/**
 * What every device shows once the last lot has sold, whoever it is. It says
 * only that the auction is over. Ticket 11 puts the results here. An admin
 * device also gets Undo, which takes back the turn that sold the last lot.
 */
export function AuctionCompleteScreen(props: { view: OpenView; auction: OpenAuction }) {
  const { auction: details } = props.view

  return (
    <Screen title={details.name} subtitle={`${details.tournamentYear} tournament`}>
      <p className="text-slate-300">
        The auction is complete. {details.sold.length === 1 ? 'The one lot has' : `All ${details.sold.length} lots have`}{' '}
        been sold.
      </p>
      <UndoControl auction={props.auction} details={details} me={props.view.me} />
    </Screen>
  )
}
