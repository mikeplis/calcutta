// Moving between pages without a router. The address bar is the only state:
// `pageAt` in the connection's links module says which page an address shows.

import { useSyncExternalStore } from 'react'
import { pageAt, type Page } from '../connection/links'

function watchAddress(onChange: () => void): () => void {
  window.addEventListener('popstate', onChange)
  return () => window.removeEventListener('popstate', onChange)
}

function address(): string {
  return window.location.href
}

/** The page the address bar points at, kept current as the address changes. */
export function usePage(): Page {
  const { pathname, search } = new URL(useSyncExternalStore(watchAddress, address))
  return pageAt({ pathname, search })
}

/** Swaps the address for another path within the app, leaving no way back to the old one. */
export function replaceAddress(path: string): void {
  window.history.replaceState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

/** Goes to a path within the app, such as `auctionPath(id)` or `/`. */
export function goTo(path: string): void {
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}
