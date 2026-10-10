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

export interface Player {
  /** Fixed for the life of the auction, and never reused after a removal. */
  id: string
  name: string
  balance: number
}

export type Stage = 'lobby'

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
  switch (action.type) {
    case 'joined':
      return join(existing, action)
  }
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

function join(current: Replay & { auction: Auction }, action: ActionOf<'joined'>): Outcome {
  const { auction } = current
  const name = action.name.trim()
  if (name === '') return { refused: 'Type a name to join.' }
  const namesake = auction.players.find((player) => player.name.toLowerCase() === name.toLowerCase())
  if (namesake !== undefined) {
    return { refused: `Someone called ${namesake.name} has already joined. Choose a different name.` }
  }
  const admitted = current.admitted + 1
  const player: Player = { id: `player-${admitted}`, name, balance: auction.startingBalance }
  return { ...current, admitted, auction: { ...auction, players: [...auction.players, player] } }
}
