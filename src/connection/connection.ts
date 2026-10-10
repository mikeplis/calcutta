// The auction connection. The only thing the screens use to reach an auction.
//
// It owns the Firestore reads and writes and the device's memory. An auction
// is one document, `auctions/<auction id>`, holding its ordered list of
// actions (ADR 0001) and the admin key made with it. Nothing computed is
// stored: every device works the auction out from the list with the rules
// module. Who this device is lives in the device's memory and nowhere else
// (ADR 0002).

import { collection, doc, onSnapshot, runTransaction, setDoc, type Firestore } from 'firebase/firestore'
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
  /** Makes this device an existing player. It changes this device's memory and nothing else. */
  choosePlayer(playerId: string): void
  /**
   * Adds an action if the rules allow it against the auction as it is at that
   * moment. Adding a player, removing one and Start are refused on a device
   * that is not the admin.
   */
  submit(action: SubmittedAction): Promise<Submitted>
}

export interface Connection {
  /** Creates an auction and makes this device its admin. */
  createAuction(details: AuctionDetails): Promise<Created>
  /** The auction at a link. Asking twice for the same auction gives the same object. */
  openAuction(auctionId: string): OpenAuction
}

interface StoredAuction {
  actions: Action[]
  adminKey: string
}

interface Remembered {
  playerId: string | null
  adminKey: string | null
}

/** The actions only an admin device may submit. */
const ADMIN_ONLY: ReadonlySet<Action['type']> = new Set(['added', 'removed', 'started'])

const UNREACHABLE ='Could not reach the auction. Check your connection and try again.'

export function connectDevice(device: { firestore: Firestore; memory: DeviceMemory }): Connection {
  const { firestore, memory } = device
  const auctions = collection(firestore, 'auctions')
  const open = new Map<string, OpenAuction>()

  function remembered(auctionId: string): Remembered {
    const nothing = { playerId: null, adminKey: null }
    try {
      const stored: unknown = JSON.parse(memory.getItem(memoryKey(auctionId)) ?? 'null')
      if (typeof stored !== 'object' || stored === null) return nothing
      const { playerId, adminKey } = stored as Record<string, unknown>
      return {
        playerId: typeof playerId === 'string' ? playerId : null,
        adminKey: typeof adminKey === 'string' ? adminKey : null,
      }
    } catch {
      return nothing
    }
  }

  function remember(auctionId: string, change: Partial<Remembered>): void {
    memory.setItem(memoryKey(auctionId), JSON.stringify({ ...remembered(auctionId), ...change }))
  }

  async function createAuction(details: AuctionDetails): Promise<Created> {
    const created: Action = {
      type: 'created',
      name: details.name,
      startingBalance: details.startingBalance,
      tournamentYear: details.tournamentYear,
    }
    const verdict = judge([], created)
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
    return { ok: true, auctionId: reference.id, adminKey: stored.adminKey }
  }

  function openAuction(auctionId: string): OpenAuction {
    const existing = open.get(auctionId)
    if (existing !== undefined) return existing

    const reference = doc(auctions, auctionId)
    const listeners = new Set<() => void>()
    const loading: AuctionView = { status: 'loading' }
    let view: AuctionView = loading
    let actions: Action[] | null = null
    let stopListening: (() => void) | null = null

    function show(next: AuctionView): void {
      view = next
      for (const listener of [...listeners]) listener()
    }

    function showAuction(): void {
      if (actions === null) return
      const auction = auctionFrom(actions)
      const { playerId, adminKey } = remembered(auctionId)
      const player = auction.players.find((candidate) => candidate.id === playerId) ?? null
      show({ status: 'open', auction, me: { player, isAdmin: adminKey !== null, adminKey } })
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
        view = loading
      }
    }

    /** Adds `action` if it is legal, and gives back the list it produced. */
    async function add(action: SubmittedAction): Promise<{ ok: true; actions: Action[] } | { ok: false; reason: string }> {
      try {
        // Firestore reruns this if another device wrote in between, so the
        // action is always judged against the list it will be added to.
        return await runTransaction(firestore, async (transaction) => {
          const stored = (await transaction.get(reference)).data() as StoredAuction | undefined
          const before = stored?.actions ?? []
          const verdict = judge(before, action)
          if (!verdict.legal) return { ok: false as const, reason: verdict.reason }
          const after = [...before, action]
          transaction.update(reference, { actions: after })
          return { ok: true as const, actions: after }
        })
      } catch (error) {
        console.error(error)
        return { ok: false, reason: UNREACHABLE }
      }
    }

    async function submit(action: SubmittedAction): Promise<Submitted> {
      // The admin key is not checked against the stored one: the auction is
      // open to anyone with the link (ADR 0002). This keeps a device that
      // never opened the admin link from running the lobby by accident.
      if (ADMIN_ONLY.has(action.type) && remembered(auctionId).adminKey === null) {
        return { ok: false, reason: 'Only the admin can do that.' }
      }
      const added = await add(action)
      return added.ok ? { ok: true } : added
    }

    async function join(name: string): Promise<Submitted> {
      const added = await add({ type: 'joined', name })
      if (!added.ok) return added
      // The newest player in the list this join produced is the one who joined.
      const joined = auctionFrom(added.actions).players.at(-1)
      if (joined !== undefined) remember(auctionId, { playerId: joined.id })
      showAuction()
      return { ok: true }
    }

    function choosePlayer(playerId: string): void {
      remember(auctionId, { playerId })
      showAuction()
    }

    const auction: OpenAuction = { auctionId, current: () => view, subscribe, join, choosePlayer, submit }
    open.set(auctionId, auction)
    return auction
  }

  return { createAuction, openAuction }
}

function memoryKey(auctionId: string): string {
  return `calcutta.auction.${auctionId}`
}
