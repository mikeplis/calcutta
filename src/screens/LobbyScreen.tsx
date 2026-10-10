import { useState, type FormEvent } from 'react'
import type { OpenAuction, OpenView } from '../connection/connection'
import { adminLink, auctionLink } from '../connection/links'
import { Button, ErrorMessage, Field, Screen, Section, textInput } from './components/ui'
import { LinkToCopy } from './components/LinkToCopy'
import { LotList } from './components/LotList'
import { AddPlayerForm, RemovePlayerButton, StartControls } from './LobbyAdminControls'
import { ChooseWhoYouAre, WhoYouAre } from './WhoYouAre'

export function LobbyScreen(props: { view: OpenView; auction: OpenAuction }) {
  const { auction: details, me } = props.view
  const { auctionId } = props.auction
  const origin = window.location.origin

  return (
    <Screen
      title={details.name}
      subtitle={`Lobby · ${details.tournamentYear} tournament · $${details.startingBalance} each`}
    >
      {me.adminKey !== null && (
        <Section title="Links">
          <LinkToCopy
            label="Auction link"
            note="Send this to everyone who is playing or watching."
            link={auctionLink(origin, auctionId)}
          />
          <LinkToCopy
            label="Admin link"
            note="Save this link somewhere safe and keep it private. Anyone who opens it becomes the admin of this auction, and it is how you become the admin again on another device."
            link={adminLink(origin, auctionId, me.adminKey)}
          />
        </Section>
      )}

      <Section title={`Players (${details.players.length})`}>
        {details.players.length === 0 ? (
          <p className="text-slate-400">Nobody has joined yet.</p>
        ) : (
          <>
            <p className="text-sm text-slate-400">In the order they joined. This is the rotation that turns follow.</p>
            <ol className="flex flex-col divide-y divide-slate-800">
              {details.players.map((player, index) => (
                <li key={player.id} className="flex items-baseline gap-3 py-2">
                  <span className="w-6 text-right text-sm text-slate-500 tabular-nums">{index + 1}</span>
                  <span className="min-w-0 flex-1 break-words">{player.name}</span>
                  {player.id === me.player?.id && <span className="text-sm text-sky-400">You</span>}
                  {me.isAdmin && <RemovePlayerButton auction={props.auction} player={player} />}
                </li>
              ))}
            </ol>
          </>
        )}
      </Section>

      {me.player === null && !me.isSpectator ? (
        <>
          <JoinForm auction={props.auction} isAdmin={me.isAdmin} />
          <ChooseWhoYouAre view={props.view} auction={props.auction} />
        </>
      ) : (
        <WhoYouAre me={me} auction={props.auction} />
      )}

      {me.isAdmin && <AddPlayerForm auction={props.auction} />}
      {me.isAdmin && <StartControls auction={props.auction} playerCount={details.players.length} />}

      <LotList tournamentYear={details.tournamentYear} />
    </Screen>
  )
}

function JoinForm(props: { auction: OpenAuction; isAdmin: boolean }) {
  const [name, setName] = useState('')
  const [joining, setJoining] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  async function join(event: FormEvent) {
    event.preventDefault()
    setJoining(true)
    setRefusal(null)
    const joined = await props.auction.join(name)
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
