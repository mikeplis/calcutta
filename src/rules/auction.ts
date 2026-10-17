// The auction rules. No Firebase, no browser, no clock.
//
// An auction is stored as its ordered list of actions (ADR 0001). This module
// turns that list, with the year's lots, into the auction as it stands, and
// says whether one more action would be legal. The screens and the Firestore
// transaction both use that one answer.
//
// The lots are given as their IDs in selling order. That is all the rules need
// to know about a lot. What is in each one is the bracket's business.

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
  /** `playerId` bid `amount` dollars for the current lot. `byAdmin` is true when the admin entered it for them. */
  | { type: 'bid'; playerId: string; amount: number; byAdmin: boolean }
  /** `playerId` passed on their turn. `byAdmin` is true when the admin entered it for them. */
  | { type: 'passed'; playerId: string; byAdmin: boolean }
  /** The admin undid the most recent bid or pass that had not already been undone. */
  | { type: 'undone' }

/** A lot that has been sold. */
export interface SoldLot {
  lotId: string
  /** The player who owns it. */
  playerId: string
  price: number
}

export interface Player {
  /** Fixed for the life of the auction, and never reused after a removal. */
  id: string
  name: string
  balance: number
  /** The lots this player has won, in the order they won them. */
  lots: SoldLot[]
}

/**
 * `lobby` until the admin presses Start, then `bidding` until the last lot
 * sells, then `complete`.
 */
export type Stage = 'lobby' | 'bidding' | 'complete'

/** Start is refused with fewer players than this in the lobby. */
export const FEWEST_PLAYERS_TO_START = 2

/** The least a lot can be opened for. Every bid is a whole number of dollars. */
export const MINIMUM_OPENING_BID = 1

export interface HighBid {
  playerId: string
  amount: number
}

/** The lot being sold now and where its bidding stands. */
export interface Bidding {
  lotId: string
  /** Null during opening, which is until the lot has its first bid. */
  highBid: HighBid | null
  /**
   * The player whose turn it is. During opening this is the player with the
   * right to open.
   */
  turnPlayerId: string
  /** The least the player whose turn it is may bid. */
  minimumBid: number
  /**
   * The players who are out for the rest of this lot, in rotation order: they
   * passed after its first bid, or they cannot afford the minimum bid.
   */
  outPlayerIds: string[]
}

/** One line of what has happened since Start. The screens put it into words. */
export type HistoryEntry =
  | { type: 'bid'; lotId: string; playerId: string; amount: number; byAdmin: boolean }
  | { type: 'passed'; lotId: string; playerId: string; byAdmin: boolean }
  | { type: 'sold'; lotId: string; playerId: string; price: number }

/** A bid or pass the admin undid. */
export interface Undone {
  /** The bid or pass that was taken back, as it stood in the history. */
  action: Extract<HistoryEntry, { type: 'bid' | 'passed' }>
  /** The sale that was reversed with it, if it had sold its lot. */
  sale: SoldLot | null
}

/** The auction as it stands. Enough to draw every screen. */
export interface Auction {
  name: string
  startingBalance: number
  tournamentYear: number
  stage: Stage
  /** In the order they joined, which is the rotation. */
  players: Player[]
  /** The lot being sold. Null in the lobby and once the auction is complete. */
  bidding: Bidding | null
  /** The lots sold so far, in the order they sold. */
  sold: SoldLot[]
  /**
   * Every bid, pass and sale since Start, the oldest first. One the admin
   * undid is not in it, and neither is the undo.
   */
  history: HistoryEntry[]
  /**
   * What the admin's undo took back, while that undo is the most recent thing
   * to have happened. Null once a player bids or passes again.
   */
  lastUndone: Undone | null
  /**
   * What an undo would take back now: the most recent bid or pass that has
   * not been undone, with the sale it caused. Null when there is none, which
   * is always so until Start.
   */
  undoable: Undone | null
}

export type Verdict = { legal: true } | { legal: false; reason: string }

/** The auction that a list of actions adds up to, selling `lots` (lot IDs in selling order). */
export function auctionFrom(actions: readonly Action[], lots: readonly string[]): Auction {
  const { auction } = replay(actions, lots)
  if (auction === null) throw new Error('An auction starts with its created action.')
  return auction
}

/** Whether `action` may be added to the end of `actions`, and if not, why. */
export function judge(actions: readonly Action[], action: Action, lots: readonly string[]): Verdict {
  const outcome = step(replay(actions, lots), action)
  return 'refused' in outcome ? { legal: false, reason: outcome.refused } : { legal: true }
}

// What replaying needs to carry between actions. `auction` is what callers
// see; the rest is bookkeeping they do not.
interface Replay {
  auction: Auction | null
  /** How many players have ever been let in. Player IDs count up from it. */
  admitted: number
  /** The IDs of the lots this auction sells, in selling order. */
  lots: readonly string[]
  /** The players who have passed on the current lot since its first bid. */
  passed: readonly string[]
  /**
   * How things stood before the most recent bid or pass that has not been
   * undone. Null when there is none, which is always so until Start.
   */
  before: Replay | null
}

type Outcome = Replay | { refused: string }

type Existing = Replay & { auction: Auction }

type ActionOf<Type extends Action['type']> = Extract<Action, { type: Type }>

function replay(actions: readonly Action[], lots: readonly string[]): Replay {
  let current: Replay = { auction: null, admitted: 0, lots, passed: [], before: null }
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
    case 'bid':
      return taken(existing, bid(existing, action))
    case 'passed':
      return taken(existing, pass(existing, action))
    case 'undone':
      return undo(existing)
    default:
      return inLobby(existing, action)
  }
}

/** The actions that belong to the lobby. Start closes it for good. */
function inLobby(current: Existing, action: ActionOf<'started' | 'joined' | 'added' | 'removed'>): Outcome {
  if (current.auction.stage !== 'lobby') {
    return {
      refused:
        action.type === 'started'
          ? 'The auction has already started.'
          : 'The auction has started. Nobody can join or leave now.',
    }
  }
  switch (action.type) {
    case 'started':
      return start(current)
    case 'joined':
      return admit(current, action.name, 'Type a name to join.')
    case 'added':
      return admit(current, action.name, 'Type the name of the player to add.')
    case 'removed':
      return remove(current, action)
  }
}

function start(current: Existing): Outcome {
  const { auction } = current
  if (auction.players.length < FEWEST_PLAYERS_TO_START) {
    return { refused: 'At least two players must be in before the auction can start.' }
  }
  if (current.lots.length === 0) return { refused: 'There are no lots to sell, so the auction cannot start.' }
  // The first player in the rotation has first right to open the first lot.
  return bringUpNextLot(current, auction, auction.players[0].id)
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
      bidding: null,
      sold: [],
      history: [],
      lastUndone: null,
      undoable: null,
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
  const player: Player = { id: `player-${admitted}`, name, balance: auction.startingBalance, lots: [] }
  return { ...current, admitted, auction: { ...auction, players: [...auction.players, player] } }
}

function bid(current: Existing, action: ActionOf<'bid'>): Outcome {
  const turn = turnOf(current, action.playerId)
  if ('refused' in turn) return turn
  const { auction } = current
  const { bidding, player } = turn
  if (!Number.isInteger(action.amount)) return { refused: 'A bid must be a whole number of dollars.' }
  if (action.amount < bidding.minimumBid) return { refused: `The minimum bid is $${bidding.minimumBid}.` }
  if (action.amount > player.balance) {
    return { refused: `${player.name} has only $${player.balance} to bid with.` }
  }
  const entry: HistoryEntry = {
    type: 'bid',
    lotId: bidding.lotId,
    playerId: player.id,
    amount: action.amount,
    byAdmin: action.byAdmin,
  }
  return carryOn(
    // Passes made during opening put nobody out, so the first bid starts with everyone in.
    { ...current, passed: bidding.highBid === null ? [] : current.passed },
    { ...auction, history: [...auction.history, entry] },
    bidding.lotId,
    { playerId: player.id, amount: action.amount },
    player.id,
  )
}

function pass(current: Existing, action: ActionOf<'passed'>): Outcome {
  const turn = turnOf(current, action.playerId)
  if ('refused' in turn) return turn
  const { bidding, player } = turn
  const entry: HistoryEntry = { type: 'passed', lotId: bidding.lotId, playerId: player.id, byAdmin: action.byAdmin }
  const auction = { ...current.auction, history: [...current.auction.history, entry] }
  if (bidding.highBid === null) {
    // A pass during opening only moves the right to open on round the rotation.
    const next = rotationAfter(auction.players, player.id).find(canOpen)
    // The player who passed can open, so the search always finds someone.
    return { ...current, auction: { ...auction, bidding: { ...bidding, turnPlayerId: (next ?? player).id } } }
  }
  return carryOn({ ...current, passed: [...current.passed, player.id] }, auction, bidding.lotId, bidding.highBid, player.id)
}

/**
 * A turn that was taken from `current`: it is what an undo would take back
 * next, and it clears what the last undo said.
 */
function taken(current: Existing, outcome: Outcome): Outcome {
  if ('refused' in outcome || outcome.auction === null) return outcome
  // The turn added its own entry, then a sale if it caused one.
  const [action, sale] = outcome.auction.history.slice(current.auction.history.length)
  if (action === undefined || action.type === 'sold') throw new Error('A turn adds a bid or pass to the history.')
  const undoable: Undone = {
    action,
    sale: sale?.type === 'sold' ? { lotId: sale.lotId, playerId: sale.playerId, price: sale.price } : null,
  }
  return { ...outcome, before: current, auction: { ...outcome.auction, lastUndone: null, undoable } }
}

/**
 * Puts the auction back as it stood before the most recent bid or pass that
 * has not been undone. That takes back a sale it caused, with the balance,
 * the lot and the turn as they were. There is no way to undo an undo.
 */
function undo(current: Existing): Outcome {
  const { before } = current
  const lastUndone = current.auction.undoable
  if (before === null || before.auction === null || lastUndone === null) {
    return { refused: 'There is no bid or pass to undo.' }
  }
  return { ...before, auction: { ...before.auction, lastUndone } }
}

/** The current lot and the player acting, or why `playerId` may not act now. */
function turnOf(current: Existing, playerId: string): { bidding: Bidding; player: Player } | { refused: string } {
  const { auction } = current
  if (auction.stage === 'lobby') return { refused: 'The auction has not started yet.' }
  if (auction.bidding === null) return { refused: 'The auction is complete.' }
  const player = auction.players.find((candidate) => candidate.id === playerId)
  if (player === undefined) return { refused: 'That player is not in this auction.' }
  if (player.id !== auction.bidding.turnPlayerId) {
    const whoseTurn = auction.players.find((candidate) => candidate.id === auction.bidding?.turnPlayerId)
    return { refused: `It is ${whoseTurn?.name ?? 'another player'}'s turn, not ${player.name}'s.` }
  }
  return { bidding: auction.bidding, player }
}

/**
 * Where a lot stands once it has a high bid and `actedId` has just bid or
 * passed: the turn goes to the next player round the rotation who is still
 * in, and if there is nobody, the lot sells.
 */
function carryOn(current: Replay, auction: Auction, lotId: string, highBid: HighBid, actedId: string): Outcome {
  const minimumBid = highBid.amount + 1
  const isOut = (player: Player) => current.passed.includes(player.id) || player.balance < minimumBid
  const others = auction.players.filter((player) => player.id !== highBid.playerId)
  const next = rotationAfter(auction.players, actedId).find((player) => others.includes(player) && !isOut(player))
  if (next === undefined) return sell(current, auction, lotId, highBid)
  const bidding: Bidding = {
    lotId,
    highBid,
    turnPlayerId: next.id,
    minimumBid,
    outPlayerIds: others.filter(isOut).map((player) => player.id),
  }
  return { ...current, auction: { ...auction, bidding } }
}

function sell(current: Replay, auction: Auction, lotId: string, highBid: HighBid): Outcome {
  const soldLot: SoldLot = { lotId, playerId: highBid.playerId, price: highBid.amount }
  const players = auction.players.map((player) =>
    player.id === highBid.playerId
      ? { ...player, balance: player.balance - highBid.amount, lots: [...player.lots, soldLot] }
      : player,
  )
  const sold: Auction = {
    ...auction,
    players,
    sold: [...auction.sold, soldLot],
    history: [...auction.history, { type: 'sold', ...soldLot }],
  }
  // The winner has first right to open the next lot.
  return bringUpNextLot(current, sold, highBid.playerId)
}

/**
 * Brings up the next unsold lot for opening. `openerId` has first right to
 * open it. If they have no money the right moves on round the rotation.
 */
function bringUpNextLot(current: Replay, auction: Auction, openerId: string): Outcome {
  const lotId = current.lots.at(auction.sold.length)
  const opener = rotationFrom(auction.players, openerId).find(canOpen)
  // The auction is complete when the last lot sells. It also ends if nobody
  // has a dollar left to open the next lot with, since nothing else could
  // ever happen.
  if (lotId === undefined || opener === undefined) {
    return { ...current, passed: [], auction: { ...auction, stage: 'complete', bidding: null } }
  }
  const bidding: Bidding = {
    lotId,
    highBid: null,
    turnPlayerId: opener.id,
    minimumBid: MINIMUM_OPENING_BID,
    outPlayerIds: auction.players.filter((player) => !canOpen(player)).map((player) => player.id),
  }
  return { ...current, passed: [], auction: { ...auction, stage: 'bidding', bidding } }
}

function canOpen(player: Player): boolean {
  return player.balance >= MINIMUM_OPENING_BID
}

/** The rotation starting with `playerId` and going once round. */
function rotationFrom(players: readonly Player[], playerId: string): Player[] {
  const index = players.findIndex((player) => player.id === playerId)
  return [...players.slice(index), ...players.slice(0, index)]
}

/** The rotation starting after `playerId` and going once round, ending with that player. */
function rotationAfter(players: readonly Player[], playerId: string): Player[] {
  const [player, ...rest] = rotationFrom(players, playerId)
  return [...rest, player]
}
