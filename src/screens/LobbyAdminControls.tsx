// What only an admin device shows in the lobby: adding a player by name,
// removing a player, and Start. The lobby screen draws these when
// `me.isAdmin` is true and never otherwise.

import { useState, type FormEvent } from 'react'
import type { OpenAuction } from '../connection/connection'
import { FEWEST_PLAYERS_TO_START, type Player } from '../rules/auction'
import { Button, ErrorMessage, Field, Section, textInput } from './components/ui'

/** Puts a player in the rotation who needs no device, such as someone phoning in their bids. */
export function AddPlayerForm(props: { onThisDevice: OpenAuction }) {
  const [name, setName] = useState('')
  const [adding, setAdding] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  async function add(event: FormEvent) {
    event.preventDefault()
    setAdding(true)
    setRefusal(null)
    const added = await props.onThisDevice.submit({ type: 'added', name })
    setAdding(false)
    if (added.ok) setName('')
    else setRefusal(added.reason)
  }

  return (
    <Section title="Add a player">
      <p className="text-sm text-slate-400">
        For someone without a device. They sit in the rotation like anyone else, and you bid for them.
      </p>
      <form onSubmit={add} className="flex flex-col gap-3">
        <Field label="Player's name">
          <input
            className={textInput}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="off"
            maxLength={40}
          />
        </Field>
        {refusal !== null && <ErrorMessage>{refusal}</ErrorMessage>}
        <Button type="submit" quiet busy={adding} busyLabel="Adding…">
          Add player
        </Button>
      </form>
    </Section>
  )
}

/** Sits on a player's row in the lobby. */
export function RemovePlayerButton(props: { onThisDevice: OpenAuction; player: Player }) {
  const [removing, setRemoving] = useState(false)

  async function remove() {
    setRemoving(true)
    // A refusal means the player is already gone or the auction has started.
    // Either way the lobby redraws and this button goes with it.
    await props.onThisDevice.submit({ type: 'removed', playerId: props.player.id })
    setRemoving(false)
  }

  return (
    <button
      type="button"
      onClick={remove}
      disabled={removing}
      aria-label={`Remove ${props.player.name}`}
      className="rounded-md border border-slate-700 px-3 py-1.5 text-sm text-slate-300 transition active:scale-[0.98] active:bg-slate-800 disabled:opacity-60"
    >
      {removing ? 'Removing…' : 'Remove'}
    </button>
  )
}

/** Start closes the lobby for good, so it asks once before it does. */
export function StartControls(props: { onThisDevice: OpenAuction; playerCount: number }) {
  const [asking, setAsking] = useState(false)
  const [starting, setStarting] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)
  const enough = props.playerCount >= FEWEST_PLAYERS_TO_START

  async function start() {
    setStarting(true)
    setRefusal(null)
    const started = await props.onThisDevice.submit({ type: 'started' })
    setStarting(false)
    setAsking(false)
    if (!started.ok) setRefusal(started.reason)
  }

  return (
    <Section title="Start">
      {refusal !== null && <ErrorMessage>{refusal}</ErrorMessage>}
      {!enough ? (
        <>
          <p className="text-sm text-slate-400">
            At least {FEWEST_PLAYERS_TO_START} players must be in before the auction can start.
          </p>
          <Button disabled>Start the auction</Button>
        </>
      ) : !asking ? (
        <>
          <p className="text-sm text-slate-400">Press Start when everyone is in.</p>
          <Button onClick={() => setAsking(true)}>Start the auction</Button>
        </>
      ) : (
        <>
          <p className="text-slate-200">
            Start with these {props.playerCount} players? After this nobody can join or be removed, and the rotation is
            fixed.
          </p>
          <Button onClick={start} busy={starting} busyLabel="Starting…">
            Start now
          </Button>
          <Button quiet onClick={() => setAsking(false)} disabled={starting}>
            Not yet
          </Button>
        </>
      )}
    </Section>
  )
}
