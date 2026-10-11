import { useState } from 'react'
import type { Me, OpenAuction } from '../../connection/connection'
import type { Auction } from '../../rules/auction'
import { Button, ErrorMessage, Section } from '../components/ui'
import { turnInWords } from './undoWording'

/**
 * Undo, on an admin device only. The button names the bid or pass it will
 * take back, which is the most recent one in the history. There is no redo,
 * so the admin sees what a tap will do before tapping.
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

  // A sale is not undone by itself. It goes with the bid or pass that caused it.
  const latestTurn = auction.history.findLast((entry) => entry.type !== 'sold') ?? null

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
        disabled={latestTurn === null}
        onClick={() => void undo()}
      >
        {latestTurn === null ? 'Nothing to undo' : `Undo ${turnInWords(latestTurn, auction.players)}`}
      </Button>
      {auction.stage === 'complete' && latestTurn !== null && (
        <p className="text-sm text-slate-400">This reopens the auction for everyone, with the last lot back up.</p>
      )}
    </Section>
  )
}
