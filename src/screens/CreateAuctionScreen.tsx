import { useState, type FormEvent } from 'react'
import { auctionPath, RECENT_AUCTIONS_PATH } from '../connection/links'
import { connection } from '../connection/thisDevice'
import { DEFAULT_STARTING_BALANCE } from '../rules/auction'
import { CURRENT_TOURNAMENT_YEAR } from '../tournament'
import { goTo } from './navigation'
import { Button, ErrorMessage, Field, Screen, textInput } from './components/ui'

export function CreateAuctionScreen() {
  const [name, setName] = useState('')
  const [startingBalance, setStartingBalance] = useState(String(DEFAULT_STARTING_BALANCE))
  const [creating, setCreating] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  async function create(event: FormEvent) {
    event.preventDefault()
    setCreating(true)
    setRefusal(null)
    const created = await connection.createAuction({
      name,
      startingBalance: startingBalance.trim() === '' ? Number.NaN : Number(startingBalance),
      tournamentYear: CURRENT_TOURNAMENT_YEAR,
    })
    setCreating(false)
    if (created.ok) goTo(auctionPath(created.auctionId))
    else setRefusal(created.reason)
  }

  return (
    <Screen title="Calcutta" subtitle={`Create an auction for the ${CURRENT_TOURNAMENT_YEAR} tournament.`}>
      <form onSubmit={create} className="flex flex-col gap-4">
        <Field label="Auction name">
          <input
            className={textInput}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Plis family 2026"
            autoFocus
          />
        </Field>
        <Field label="Starting balance for every player ($)">
          <input
            className={textInput}
            value={startingBalance}
            onChange={(event) => setStartingBalance(event.target.value)}
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
          />
        </Field>
        {refusal !== null && <ErrorMessage>{refusal}</ErrorMessage>}
        <Button type="submit" busy={creating} busyLabel="Creating…">
          Create auction
        </Button>
      </form>
      <Button quiet onClick={() => goTo(RECENT_AUCTIONS_PATH)}>
        Recent auctions
      </Button>
    </Screen>
  )
}
