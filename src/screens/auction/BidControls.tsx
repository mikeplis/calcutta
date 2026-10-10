import { useState, type FormEvent } from 'react'
import type { OpenAuction } from '../../connection/connection'
import type { Bidding, Player } from '../../rules/auction'
import { Button, ErrorMessage, Field, Section, textInput } from '../components/ui'
import { QuickBidButtons } from './QuickBidButtons'
import { amountTyped } from './quickBids'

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
        ? { type: 'bid', playerId: player.id, amount: amountTyped(amount), byAdmin: false }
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
        <Field label={`Your bid · minimum bid $${bidding.minimumBid} · your balance $${player.balance}`}>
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
        <QuickBidButtons
          opening={opening}
          typed={amount}
          minimumBid={bidding.minimumBid}
          balance={player.balance}
          disabled={sending !== null}
          onPick={(picked) => setAmount(String(picked))}
        />
        {refusal !== null && <ErrorMessage>{refusal}</ErrorMessage>}
        <div className="flex gap-2">
          <Button
            type="button"
            quiet
            className="flex-1"
            busy={sending === 'pass'}
            busyLabel="Passing…"
            disabled={sending !== null}
            onClick={() => void send('pass')}
          >
            Pass
          </Button>
          <Button
            type="submit"
            className="flex-[2]"
            busy={sending === 'bid'}
            busyLabel="Bidding…"
            disabled={sending !== null}
          >
            {opening ? 'Open' : 'Bid'}
          </Button>
        </div>
      </form>
    </Section>
  )
}
