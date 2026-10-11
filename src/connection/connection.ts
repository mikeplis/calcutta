// The auction connection. The only thing the screens use to reach an auction.
//
// It owns the Firestore reads and writes and the device's memory. An auction
// is one document, `auctions/<auction id>`, holding its ordered list of
// actions (ADR 0001) and the admin key made with it. Nothing computed is
// stored: every device works the auction out from the list with the rules
// module, selling the lots of the auction's tournament year. Who this device
// is lives in the device's memory and nowhere else (ADR 0002).

import { collection, doc, onSnapshot, runTransaction, setDoc, type Firestore } from 'firebase/firestore'
import { bracketFor } from '../bracket/bracket'
import { auctionFrom, judge, type Action, type Auction, type Player } from '../rules/auction'
import type { DeviceMemory } from './deviceMemory'

export interface AuctionDetails {
  name: string
  startingBalance: number
  tournamentYear: number
}

export type Created = { ok: true; auctionId: string; adminKey: string } | { ok: false; reason: string }

/** How an attempt to change the auction went. `reason` is fit to show to the person. */
export type Submitted = { ok: true } | { ok: false; reason: string }

/** Who this device is in one auction. */
export interface Me {
  /** The player this device is, or null if it is not one. */
  player: Player | null
  /** True once the device has chosen to watch. A spectator is never a player. */
  isSpectator: boolean
  isAdmin: boolean
  /** Held by admin devices only. It goes in the admin link. */
  adminKey: string | null
}

export interface OpenView {
  status: 'open'
  auction: Auction
  me: Me
}

export type AuctionView =
  | { status: 'loading' }
  /** No auction has this link. */
  | { status: 'missing' }
  /** The auction could not be read. */
  | { status: 'failed' }
  | OpenView

/** Every action a device can add to an auction that already exists. */
export type SubmittedAction = Exclude<Action, { type: 'created' }>

/** One auction as this device sees it. */
export interface OpenAuction {
  auctionId: string
  /**
   * What this device sees now. It is the same object until something changes,
   * and it is `loading` whenever nobody is subscribed.
   */
  current(): AuctionView
  /** Calls `listener` whenever `current()` changes. Returns how to stop. */
  subscribe(listener: () => void): () => void
  /** Joins the lobby under `name` and makes this device that player. */
  join(name: string): Promise<Submitted>
  /**
   * Adds an action if the rules allow it against the auction as it is at that
   * moment. Adding a player, removing one, Start and undo are refused on a
   * device that is not the admin. A bid or pass is refused unless it is for the
   * player this device is, or is marked `byAdmin` on an admin device.
   *
   * A bid, a pass and an undo are meant for the auction the device was
   * showing when it was sent. While the device is subscribed, one of those is
   * refused if anything has been added to the auction since, even where the
   * rules would still allow it: a second Undo for one mistake, or a bid that
   * would now open the next lot. A device that is not subscribed is showing
   * nothing, and what it sends is judged by the rules alone.
   */
  submit(action: SubmittedAction): Promise<Submitted>
  /**
   * Makes this device an existing player, taking the answer at face value
   * (ADR 0002). Only the device's memory changes. The auction does not.
   */
  choosePlayer(playerId: string): void
  /** Makes this device a spectator. Only the device's memory changes. */
  watch(): void
  /** Forgets which player this device is, or that it is watching, so it is asked again. */
  chooseAgain(): void
}

/** An auction this device has visited. */
export interface RecentAuction {
  auctionId: string
  name: string
  /** When this device last opened it, in milliseconds since the epoch. */
  visitedAt: number
}

export interface Connection {
  /** Creates an auction and makes this device its admin. */
  createAuction(details: AuctionDetails): Promise<Created>
  /**
   * The auction at a link. Asking twice for the same auction gives the same
   * object. Pass the key from an admin link as `adminKey` and the device
   * becomes the admin of that auction, if it is the key made with the auction.
   */
  openAuction(auctionId: string, adminKey?: string | null): OpenAuction
  /** The auctions this device has visited, the most recently visited first. */
  recentAuctions(): RecentAuction[]
}

interface StoredAuction {
  actions: Action[]
  adminKey: string
}

interface Remembered {
  playerId: string | null
  spectator: boolean
  adminKey: string | null
}

const RECENT_AUCTIONS_KEY = 'calcutta.recent'

/** The actions only an admin device may submit. */
const ADMIN_ONLY: ReadonlySet<Action['type']> = new Set(['added', 'removed', 'started', 'undone'])

const NOT_THE_ADMIN = 'Only the admin can do that.'

const UNREACHABLE = 'Could not reach the auction. Check your connection and try again.'

const MOVED_ON = 'The auction moved on before that reached it. Look at where it stands now.'

/**
 * The actions that are meant for the auction exactly as the device saw it.
 * The lobby's are not among them: several players join at the same moment,
 * and each join stands whatever the others did.
 */
const FOR_THE_AUCTION_AS_SEEN: ReadonlySet<Action['type']> = new Set(['bid', 'passed', 'undone'])

export function connectDevice(device: {
  firestore: Firestore
  memory: DeviceMemory
  /** The time now, in milliseconds since the epoch. Tests set it. */
  now?: () => number
}): Connection {
  const { firestore, memory, now = Date.now } = device
  const auctions = collection(firestore, 'auctions')
  const open = new Map<string, { auction: OpenAuction; refresh: () => void }>()
  /** Keys from admin links that have not yet been checked against their auction. */
  const offeredAdminKeys = new Map<string, string>()

  function remembered(auctionId: string): Remembered {
    const nothing = { playerId: null, spectator: false, adminKey: null }
    try {
      const stored: unknown = JSON.parse(memory.getItem(memoryKey(auctionId)) ?? 'null')
      if (typeof stored !== 'object' || stored === null) return nothing
      const { playerId, spectator, adminKey } = stored as Record<string, unknown>
      return {
        playerId: typeof playerId === 'string' ? playerId : null,
        spectator: spectator === true,
        adminKey: typeof adminKey === 'string' ? adminKey : null,
      }
    } catch {
      return nothing
    }
  }

  function remember(auctionId: string, change: Partial<Remembered>): void {
    memory.setItem(memoryKey(auctionId), JSON.stringify({ ...remembered(auctionId), ...change }))
  }

  function recentAuctions(): RecentAuction[] {
    try {
      const stored: unknown = JSON.parse(memory.getItem(RECENT_AUCTIONS_KEY) ?? '[]')
      if (!Array.isArray(stored)) return []
      return stored.filter(isRecentAuction)
    } catch {
      return []
    }
  }

  function rememberVisit(auctionId: string, name: string): void {
    const others = recentAuctions().filter((recent) => recent.auctionId !== auctionId)
    memory.setItem(RECENT_AUCTIONS_KEY, JSON.stringify([{ auctionId, name, visitedAt: now() }, ...others]))
  }

  async function createAuction(details: AuctionDetails): Promise<Created> {
    const created: Action = {
      type: 'created',
      name: details.name,
      startingBalance: details.startingBalance,
      tournamentYear: details.tournamentYear,
    }
    const verdict = judge([], created, lotsSoldIn([created]))
    if (!verdict.legal) return { ok: false, reason: verdict.reason }

    const reference = doc(auctions)
    const stored: StoredAuction = { actions: [created], adminKey: crypto.randomUUID() }
    try {
      await setDoc(reference, stored)
    } catch (error) {
      console.error(error)
      return { ok: false, reason: UNREACHABLE }
    }
    remember(reference.id, { adminKey: stored.adminKey })
    rememberVisit(reference.id, auctionFrom(stored.actions, lotsSoldIn(stored.actions)).name)
    return { ok: true, auctionId: reference.id, adminKey: stored.adminKey }
  }

  function openAuction(auctionId: string, adminKey: string | null = null): OpenAuction {
    if (adminKey !== null) offeredAdminKeys.set(auctionId, adminKey)
    const existing = open.get(auctionId)
    if (existing !== undefined) {
      if (adminKey !== null) existing.refresh()
      return existing.auction
    }

    const reference = doc(auctions, auctionId)
    const listeners = new Set<() => void>()
    const loading: AuctionView = { status: 'loading' }
    let view: AuctionView = loading
    /**
     * The list this device is showing, which is the longest it has received
     * or written while subscribed. Null while it is showing nothing.
     */
    let actions: Action[] | null = null
    /** The admin key made with the auction, once the auction has been read. */
    let trueAdminKey: string | null = null
    let visitRemembered = false
    let stopListening: (() => void) | null = null

    function show(next: AuctionView): void {
      view = next
      for (const listener of [...listeners]) listener()
    }

    function showAuction(): void {
      if (actions === null) return
      const auction = auctionFrom(actions, lotsSoldIn(actions))
      const offered = offeredAdminKeys.get(auctionId)
      if (offered !== undefined) {
        offeredAdminKeys.delete(auctionId)
        // A key that is not this auction's is dropped, and costs the device nothing.
        if (offered === trueAdminKey) remember(auctionId, { adminKey: offered })
      }
      if (!visitRemembered) {
        visitRemembered = true
        rememberVisit(auctionId, auction.name)
      }
      const { playerId, spectator, adminKey } = remembered(auctionId)
      const player = auction.players.find((candidate) => candidate.id === playerId) ?? null
      const isAdmin = adminKey !== null && adminKey === trueAdminKey
      show({
        status: 'open',
        auction,
        me: { player, isSpectator: spectator && player === null, isAdmin, adminKey: isAdmin ? adminKey : null },
      })
    }

    function subscribe(listener: () => void): () => void {
      listeners.add(listener)
      stopListening ??= onSnapshot(
        reference,
        (snapshot) => {
          const stored = snapshot.data() as StoredAuction | undefined
          if (stored === undefined) {
            actions = null
            show({ status: 'missing' })
          } else {
            trueAdminKey = stored.adminKey
            // The list only grows, so a shorter one is news from before this
            // device's own last write, arriving late.
            if (actions !== null && stored.actions.length < actions.length) return
            actions = stored.actions
            showAuction()
          }
        },
        (error) => {
          console.error(error)
          show({ status: 'failed' })
        },
      )
      return () => {
        listeners.delete(listener)
        if (listeners.size > 0) return
        stopListening?.()
        stopListening = null
        actions = null
        trueAdminKey = null
        visitRemembered = false
        view = loading
      }
    }

    /** Adds `action` if it is legal, and gives back the list it produced. */
    async function add(action: SubmittedAction): Promise<{ ok: true; actions: Action[] } | { ok: false; reason: string }> {
      // How long the list was when the device sent this. A position in the
      // list is not about the device, and it is not stored (ADR 0002).
      const seen = FOR_THE_AUCTION_AS_SEEN.has(action.type) ? (actions?.length ?? null) : null
      let added: { ok: true; actions: Action[] } | { ok: false; reason: string }
      try {
        // Firestore reruns this if another device wrote in between, so the
        // action is always judged against the list it will be added to.
        added = await runTransaction(firestore, async (transaction) => {
          const stored = (await transaction.get(reference)).data() as StoredAuction | undefined
          const before = stored?.actions ?? []
          // The rules go first: their reason says more than "it moved on".
          const verdict = judge(before, action, lotsSoldIn(before))
          if (!verdict.legal) return { ok: false as const, reason: verdict.reason }
          if (seen !== null && before.length !== seen) return { ok: false as const, reason: MOVED_ON }
          const after = [...before, action]
          transaction.update(reference, { actions: after })
          return { ok: true as const, actions: after }
        })
      } catch (error) {
        console.error(error)
        return { ok: false, reason: UNREACHABLE }
      }
      // The device has now seen its own change, without waiting to be sent it,
      // so the next thing it sends is not refused for it.
      if (added.ok && actions !== null && added.actions.length > actions.length) {
        actions = added.actions
        showAuction()
      }
      return added
    }

    async function submit(action: SubmittedAction): Promise<Submitted> {
      // The admin key is not checked against the stored one: the auction is
      // open to anyone with the link (ADR 0002). This keeps a device that
      // never opened the admin link from running the lobby by accident.
      const { playerId, adminKey } = remembered(auctionId)
      if (ADMIN_ONLY.has(action.type) && adminKey === null) return { ok: false, reason: NOT_THE_ADMIN }
      if (action.type === 'bid' || action.type === 'passed') {
        // A turn is taken by the player it belongs to, on a device that is
        // that player, or entered for them by the admin and recorded as such.
        if (action.byAdmin && adminKey === null) return { ok: false, reason: NOT_THE_ADMIN }
        if (!action.byAdmin && action.playerId !== playerId) {
          return { ok: false, reason: 'This device is not that player.' }
        }
      }
      const added = await add(action)
      return added.ok ? { ok: true } : added
    }

    async function join(name: string): Promise<Submitted> {
      const added = await add({ type: 'joined', name })
      if (!added.ok) return added
      // The newest player in the list this join produced is the one who joined.
      const joined = auctionFrom(added.actions, lotsSoldIn(added.actions)).players.at(-1)
      if (joined !== undefined) remember(auctionId, { playerId: joined.id, spectator: false })
      showAuction()
      return { ok: true }
    }

    function choosePlayer(playerId: string): void {
      remember(auctionId, { playerId, spectator: false })
      showAuction()
    }

    function watch(): void {
      remember(auctionId, { playerId: null, spectator: true })
      showAuction()
    }

    function chooseAgain(): void {
      remember(auctionId, { playerId: null, spectator: false })
      showAuction()
    }

    const auction: OpenAuction = {
      auctionId,
      current: () => view,
      subscribe,
      join,
      submit,
      choosePlayer,
      watch,
      chooseAgain,
    }
    open.set(auctionId, { auction, refresh: showAuction })
    return auction
  }

  return { createAuction, openAuction, recentAuctions }
}

/**
 * The IDs of the lots an auction sells, in selling order: those of the bracket
 * for the tournament year it was created with. A year with no bracket has none.
 */
function lotsSoldIn(actions: readonly Action[]): string[] {
  const created = actions.find((action) => action.type === 'created')
  if (created === undefined) return []
  return bracketFor(created.tournamentYear)?.lots.map((lot) => lot.id) ?? []
}

function memoryKey(auctionId: string): string {
  return `calcutta.auction.${auctionId}`
}

function isRecentAuction(value: unknown): value is RecentAuction {
  if (typeof value !== 'object' || value === null) return false
  const { auctionId, name, visitedAt } = value as Record<string, unknown>
  return typeof auctionId === 'string' && typeof name === 'string' && typeof visitedAt === 'number'
}
