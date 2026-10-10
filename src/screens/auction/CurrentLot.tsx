import { bracketFor, lotName } from '../../bracket/bracket'
import { Section } from '../components/ui'

/** The lot being sold now. */
export function CurrentLot(props: { tournamentYear: number; lotId: string }) {
  const lot = bracketFor(props.tournamentYear)?.lots.find((each) => each.id === props.lotId)

  return (
    <Section title="Current lot">
      <p className="text-2xl font-semibold break-words">{lot !== undefined ? lotName(lot) : props.lotId}</p>
    </Section>
  )
}
