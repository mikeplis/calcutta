import type { OpenView } from '../connection/connection'
import { Screen } from './components/ui'

/**
 * What every device shows once the last lot has sold, whoever it is. It says
 * only that the auction is over. Ticket 11 puts the results here.
 */
export function AuctionCompleteScreen(props: { view: OpenView }) {
  const { auction: details } = props.view

  return (
    <Screen title={details.name} subtitle={`${details.tournamentYear} tournament`}>
      <p className="text-slate-300">
        The auction is complete. {details.sold.length === 1 ? 'The one lot has' : `All ${details.sold.length} lots have`}{' '}
        been sold.
      </p>
    </Screen>
  )
}
