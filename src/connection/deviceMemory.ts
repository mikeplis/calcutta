// What a device remembers between visits (ADR 0002). In the browser this is
// `localStorage`, which already has this shape, behind `browserMemory`. Tests
// give each simulated device a memory of its own.

export interface DeviceMemory {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

/** A memory that lasts as long as the object does. */
export function blankMemory(): DeviceMemory {
  const items = new Map<string, string>()
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value)
    },
  }
}

/**
 * A browser's own storage, for as much of it as works. Storage can refuse a
 * write at any time, when the disk is full for example, and some browsers
 * refuse it altogether in private windows. A value it refuses is remembered
 * until the page is reloaded, and hides the older one still in storage.
 *
 * `storage` is a function because reading `window.localStorage` can itself throw.
 */
export function browserMemory(storage: () => DeviceMemory): DeviceMemory {
  const unsaved = new Map<string, string>()
  return {
    getItem(key) {
      const value = unsaved.get(key)
      if (value !== undefined) return value
      try {
        return storage().getItem(key)
      } catch {
        return null
      }
    },
    setItem(key, value) {
      try {
        storage().setItem(key, value)
        unsaved.delete(key)
      } catch {
        unsaved.set(key, value)
      }
    },
  }
}
