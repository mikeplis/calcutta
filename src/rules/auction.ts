// The auction rules. No Firebase, no browser, no clock.
//
// An auction is stored as its ordered list of actions (ADR 0001). This module
// turns that list into the auction as it stands, and says whether one more
// action would be legal. The screens and the Firestore transaction both use
// that one answer.

export const DEFAULT_STARTING_BALANCE = 100

/** Everything that can happen in an auction. The stored list holds only these. */
export type Action =
  | { type: 'created'; name: string; startingBalance: number; tournamentYear: number }
  | { type: 'joined'; name: string }
  /** The admin put a player in by name. That player needs no device. */
  | { type: 'added'; name: string }
  /** The admin took a player out of the lobby. */
  | { type: 'removed'; playerId: string }
  /** The admin pressed Start. The lobby closes for good. */
  | { type: 'started' }

export interface Player {
  /** Fixed for the life of the auction, and never reused after a removal. */
  id: string
  name: string
  balance: number
}

/** `lobby` until the admin presses Start, then `bidding`. */
export type Stage = 'lobby' | 'bidding'

/** Start is refused with fewer players than this in the lobby. */
export const FEWEST_PLAYERS_TO_START = 2

/** The auction as it stands. Enough to draw every screen. */
export interface Auction {
  name: string
  startingBalance: number
  tournamentYear: number
  stage: Stage
  /** In the order they joined, which is the rotation. */
  players: Player[]
}

export type Verdict = { legal: true } | { legal: false; reason: string }

/** The auction that a list of actions adds up to. */
export function auctionFrom(actions: readonly Action[]): Auction {
  const { auction } = replay(actions)
  if (auction === null) throw new Error('An auction starts with its created action.')
  return auction
}

/** Whether `action` may be added to the end of `actions`, and if not, why. */
export function judge(actions: readonly Action[], action: Action): Verdict {
  const outcome = step(replay(actions), action)
  return 'refused' in outcome ? { legal: false, reason: outcome.refused } : { legal: true }
}

// What replaying needs to carry between actions. `auction` is what callers
// see; the rest is bookkeeping they do not.
interface Replay {
  auction: Auction | null
  /** How many players have ever been let in. Player IDs count up from it. */
  admitted: number
}

type Outcome = Replay | { refused: string }

type Existing = Replay & { auction: Auction }

type ActionOf<Type extends Action['type']> = Extract<Action, { type: Type }>

function replay(actions: readonly Action[]): Replay {
  let current: Replay = { auction: null, admitted: 0 }
  for (const action of actions) {
    const outcome = step(current, action)
    // An illegal action never changes the state.
    if (!('refused' in outcome)) current = outcome
  }
  return current
}

function step(current: Replay, action: Action): Outcome {
  if (action.type === 'created') return create(current, action)
  if (current.auction === null) return { refused: 'This auction does not exist.' }
  const existing = { ...current, auction: current.auction }
  if (existing.auction.stage !== 'lobby') {
    // Everything below belongs to the lobby, and Start closes it for good.
    return {
      refused:
        action.type === 'started'
          ? 'The auction has already started.'
          : 'The auction has started. Nobody can join or leave now.',
    }
  }
  switch (action.type) {
    case 'started':
      return start(existing)
    case 'joined':
      return admit(existing, action.name, 'Type a name to join.')
    case 'added':
      return admit(existing, action.name, 'Type the name of the player to add.')
    case 'removed':
      return remove(existing, action)
  }
}

function start(current: Existing): Outcome {
  const { auction } = current
  if (auction.players.length < FEWEST_PLAYERS_TO_START) {
    return { refused: 'At least two players must be in before the auction can start.' }
  }
  return { ...current, auction: { ...auction, stage: 'bidding' } }
}

function remove(current: Existing, action: ActionOf<'removed'>): Outcome {
  const { auction } = current
  const staying = auction.players.filter((player) => player.id !== action.playerId)
  if (staying.length === auction.players.length) return { refused: 'That player is not in this auction.' }
  // `admitted` stays as it is, so the removed player's ID is never used again.
  return { ...current, auction: { ...auction, players: staying } }
}

function create(current: Replay, action: ActionOf<'created'>): Outcome {
  if (current.auction !== null) return { refused: 'This auction has already been created.' }
  const name = action.name.trim()
  if (name === '') return { refused: 'Give the auction a name.' }
  if (!Number.isInteger(action.startingBalance) || action.startingBalance < 1) {
    return { refused: 'The starting balance must be a whole number of dollars, $1 or more.' }
  }
  return {
    ...current,
    auction: {
      name,
      startingBalance: action.startingBalance,
      tournamentYear: action.tournamentYear,
      stage: 'lobby',
      players: [],
    },
  }
}

/** Lets a player into the lobby, at the end of the rotation. Joining and being added differ only in who typed the name. */
function admit(current: Existing, typedName: string, refusalIfEmpty: string): Outcome {
  const { auction } = current
  const name = typedName.trim()
  if (name === '') return { refused: refusalIfEmpty }
  const namesake = auction.players.find((player) => player.name.toLowerCase() === name.toLowerCase())
  if (namesake !== undefined) {
    return { refused: `Someone called ${namesake.name} has already joined. Choose a different name.` }
  }
  const admitted = current.admitted + 1
  const player: Player = { id: `player-${admitted}`, name, balance: auction.startingBalance }
  return { ...current, admitted, auction: { ...auction, players: [...auction.players, player] } }
}
