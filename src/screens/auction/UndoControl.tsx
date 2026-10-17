import { useState } from 'react'
import { lotNameIn } from '../../bracket/bracket'
import type { Me, OpenAuction } from '../../connection/connection'
import type { Auction } from '../../rules/auction'
import { Button, ErrorMessage, Section } from '../components/ui'
import { undoLabel } from './undoWording'

/**
 * Undo, on an admin device only. The button names the bid or pass it will
 * take back, and any sale that goes with it, exactly as the rules will undo
 * them. There is no redo, so the admin sees what a tap will do before tapping.
 *
 * It draws nothing on any other device, so a screen can render it for
 * everyone. It works while lots are being sold and once the auction is
 * complete, where it takes back the turn that sold the last lot.
 */
export function UndoControl(props: { onThisDevice: OpenAuction; auction: Auction; me: Me }) {
  const { auction } = props
  const [undoing, setUndoing] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)
  if (!props.me.isAdmin) return null

  const nameOfLot = (lotId: string) => lotNameIn(auction.tournamentYear, lotId)

  async function undo() {
    setUndoing(true)
    setRefusal(null)
    const sent = await props.onThisDevice.submit({ type: 'undone' })
    setUndoing(false)
    if (!sent.ok) setRefusal(sent.reason)
  }

  return (
    <Section title="Admin">
      {refusal !== null && <ErrorMessage>{refusal}</ErrorMessage>}
      <Button
        quiet
        className="break-words"
        busy={undoing}
        busyLabel="Undoing…"
        disabled={auction.undoable === null}
        onClick={() => void undo()}
      >
        {undoLabel(auction, nameOfLot)}
      </Button>
      {auction.stage === 'complete' && auction.undoable !== null && (
        <p className="text-sm text-slate-400">This reopens the auction for everyone, with the last lot back up.</p>
      )}
    </Section>
  )
}
