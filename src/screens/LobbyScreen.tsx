import { useState, type FormEvent } from 'react'
import type { OpenAuction, OpenView } from '../connection/connection'
import { Button, ErrorMessage, Field, Screen, Section, textInput } from './components/ui'
import { Links } from './components/Links'
import { LotList } from './components/LotList'
import { AddPlayerForm, RemovePlayerButton, StartControls } from './LobbyAdminControls'
import { ChooseWhoYouAre, WhoYouAre } from './WhoYouAre'

export function LobbyScreen(props: { view: OpenView; onThisDevice: OpenAuction }) {
  const { onThisDevice } = props
  const { auction, me } = props.view
  const { auctionId } = onThisDevice

  return (
    <Screen
      title={auction.name}
      subtitle={`Lobby · ${auction.tournamentYear} tournament · $${auction.startingBalance} each`}
    >
      <Links auctionId={auctionId} me={me} />

      <Section title={`Players (${auction.players.length})`}>
        {auction.players.length === 0 ? (
          <p className="text-slate-400">Nobody has joined yet.</p>
        ) : (
          <>
            <p className="text-sm text-slate-400">In the order they joined. This is the rotation that turns follow.</p>
            <ol className="flex flex-col divide-y divide-slate-800">
              {auction.players.map((player, index) => (
                <li key={player.id} className="flex items-baseline gap-3 py-2">
                  <span className="w-6 text-right text-sm text-slate-500 tabular-nums">{index + 1}</span>
                  <span className="min-w-0 flex-1 break-words">{player.name}</span>
                  {player.id === me.player?.id && <span className="text-sm text-sky-400">You</span>}
                  {me.isAdmin && <RemovePlayerButton onThisDevice={onThisDevice} player={player} />}
                </li>
              ))}
            </ol>
          </>
        )}
      </Section>

      {me.player === null && !me.isSpectator ? (
        <>
          <JoinForm onThisDevice={onThisDevice} isAdmin={me.isAdmin} />
          <ChooseWhoYouAre
            players={auction.players}
            onThisDevice={onThisDevice}
            title="Already joined?"
            note="Tap your name to carry on as yourself on this device. You can be in on a phone and a laptop at once."
          />
        </>
      ) : (
        <WhoYouAre me={me} onThisDevice={onThisDevice} started={false} />
      )}

      {me.isAdmin && <AddPlayerForm onThisDevice={onThisDevice} />}
      {me.isAdmin && <StartControls onThisDevice={onThisDevice} playerCount={auction.players.length} />}

      <LotList tournamentYear={auction.tournamentYear} />
    </Screen>
  )
}

function JoinForm(props: { onThisDevice: OpenAuction; isAdmin: boolean }) {
  const [name, setName] = useState('')
  const [joining, setJoining] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  async function join(event: FormEvent) {
    event.preventDefault()
    setJoining(true)
    setRefusal(null)
    const joined = await props.onThisDevice.join(name)
    setJoining(false)
    if (!joined.ok) setRefusal(joined.reason)
  }

  return (
    <Section title="Join">
      {props.isAdmin && (
        <p className="text-sm text-slate-400">
          You are the admin. Join to bid in this auction yourself, or leave this empty to run it without playing.
        </p>
      )}
      <form onSubmit={join} className="flex flex-col gap-3">
        <Field label="Your name">
          <input
            className={textInput}
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="given-name"
            maxLength={40}
          />
        </Field>
        {refusal !== null && <ErrorMessage>{refusal}</ErrorMessage>}
        <Button type="submit" busy={joining} busyLabel="Joining…">
          Join
        </Button>
      </form>
    </Section>
  )
}
