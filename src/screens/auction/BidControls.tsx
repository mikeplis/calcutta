import { useState, type FormEvent } from 'react'
import type { OpenAuction } from '../../connection/connection'
import type { Bidding, Player } from '../../rules/auction'
import { Button, ErrorMessage, Field, Section, textInput } from '../components/ui'

/**
 * Bid and pass for `player`, whose turn it is. The rules decide whether the
 * bid stands. A refusal is shown with its reason.
 */
export function BidControls(props: { auction: OpenAuction; player: Player; bidding: Bidding }) {
  const { player, bidding } = props
  const [amount, setAmount] = useState(String(bidding.minimumBid))
  const [sending, setSending] = useState<'bid' | 'pass' | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)
  const opening = bidding.highBid === null

  async function send(which: 'bid' | 'pass') {
    setSending(which)
    setRefusal(null)
    const sent = await props.auction.submit(
      which === 'bid'
        ? // An empty box is not a number, and the rules refuse it as one.
          { type: 'bid', playerId: player.id, amount: amount.trim() === '' ? Number.NaN : Number(amount), byAdmin: false }
        : { type: 'passed', playerId: player.id, byAdmin: false },
    )
    setSending(null)
    if (!sent.ok) setRefusal(sent.reason)
  }

  function bid(event: FormEvent) {
    event.preventDefault()
    void send('bid')
  }

  return (
    <Section title={opening ? 'Your turn to open' : 'Your turn'}>
      <form onSubmit={bid} className="flex flex-col gap-3">
        <Field label={`Your bid, from $${bidding.minimumBid} to $${player.balance}`}>
          <input
            className={`${textInput} tabular-nums`}
            type="number"
            inputMode="numeric"
            min={bidding.minimumBid}
            max={player.balance}
            step={1}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </Field>
        {refusal !== null && <ErrorMessage>{refusal}</ErrorMessage>}
        <Button type="submit" busy={sending === 'bid'} busyLabel="Bidding…" disabled={sending !== null}>
          {opening ? 'Open' : 'Bid'}
        </Button>
        <Button
          type="button"
          quiet
          busy={sending === 'pass'}
          busyLabel="Passing…"
          disabled={sending !== null}
          onClick={() => void send('pass')}
        >
          Pass
        </Button>
      </form>
    </Section>
  )
}
