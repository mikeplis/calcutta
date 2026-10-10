// What a device remembers between visits (ADR 0002). In the browser this is
// `localStorage`, which already has this shape. Tests give each simulated
// device a memory of its own.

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
