import { useState, type FormEvent } from 'react'
import type { OpenAuction } from '../../connection/connection'
import type { Bidding, Player } from '../../rules/auction'
import { Button, ErrorMessage, Field, Section, textInput } from '../components/ui'
import { wordsFor } from './turnTaker'

/**
 * Bid and pass for `player`, whose turn it is. The rules decide whether the
 * bid stands. A refusal is shown with its reason.
 *
 * `byAdmin` is true when the admin is acting as `player`. The controls then
 * carry the player's name and are amber where a player's own are blue, and
 * what they send is recorded as entered by the admin.
 */
export function BidControls(props: { auction: OpenAuction; player: Player; bidding: Bidding; byAdmin: boolean }) {
  const { player, bidding, byAdmin } = props
  const words = wordsFor({ player, byAdmin }, bidding)
  const [amount, setAmount] = useState(String(bidding.minimumBid))
  const [sending, setSending] = useState<'bid' | 'pass' | null>(null)
  const [refusal, setRefusal] = useState<string | null>(null)

  async function send(which: 'bid' | 'pass') {
    setSending(which)
    setRefusal(null)
    const sent = await props.auction.submit(
      which === 'bid'
        ? // An empty box is not a number, and the rules refuse it as one.
          { type: 'bid', playerId: player.id, amount: amount.trim() === '' ? Number.NaN : Number(amount), byAdmin }
        : { type: 'passed', playerId: player.id, byAdmin },
    )
    setSending(null)
    if (!sent.ok) setRefusal(sent.reason)
  }

  function bid(event: FormEvent) {
    event.preventDefault()
    void send('bid')
  }

  return (
    <Section title={words.title}>
      <form onSubmit={bid} className="flex flex-col gap-3">
        {words.notice !== null && (
          <p className="rounded-lg border border-amber-500 bg-amber-950 px-3 py-2 text-sm text-amber-200">{words.notice}</p>
        )}
        <Field label={words.amount}>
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
        <Button
          type="submit"
          className={byAdmin ? 'bg-amber-400! active:bg-amber-300!' : ''}
          busy={sending === 'bid'}
          busyLabel={words.bidding}
          disabled={sending !== null}
        >
          {words.bid}
        </Button>
        <Button
          type="button"
          quiet
          className={byAdmin ? 'border-amber-400! text-amber-200!' : ''}
          busy={sending === 'pass'}
          busyLabel={words.passing}
          disabled={sending !== null}
          onClick={() => void send('pass')}
        >
          {words.pass}
        </Button>
      </form>
    </Section>
  )
}
