import { describe, expect, it } from 'vitest'
import { blankMemory, browserMemory } from './deviceMemory'

const THIS_AUCTION = 'calcutta.auction.this'
const OTHER_AUCTION = 'calcutta.auction.other'

function startBrowser() {
  const disk = blankMemory()
  const broken = { access: false, reads: false, writes: false }
  const storage = {
    getItem(key: string) {
      if (broken.reads) throw new DOMException('Access is denied.', 'SecurityError')
      return disk.getItem(key)
    },
    setItem(key: string, value: string) {
      if (broken.writes) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError')
      disk.setItem(key, value)
    },
  }
  return {
    broken,
    openTab: () =>
      browserMemory(() => {
        if (broken.access) throw new DOMException('Access is denied.', 'SecurityError')
        return storage
      }),
  }
}

describe('what a browser remembers', () => {
  it('lasts through a reload while storage works', () => {
    const { openTab } = startBrowser()
    openTab().setItem(THIS_AUCTION, 'Ann')

    expect(openTab().getItem(THIS_AUCTION)).toBe('Ann')
    expect(openTab().getItem(OTHER_AUCTION)).toBeNull()
  })

  it('takes a first choice made after storage fills up', () => {
    const { broken, openTab } = startBrowser()
    const tab = openTab()
    broken.writes = true
    tab.setItem(THIS_AUCTION, 'Ann')

    expect(tab.getItem(THIS_AUCTION)).toBe('Ann')
  })

  it('never goes back to the saved role after a change that could not be saved', () => {
    const { broken, openTab } = startBrowser()
    const tab = openTab()
    tab.setItem(THIS_AUCTION, 'Ann')
    broken.writes = true

    tab.setItem(THIS_AUCTION, 'Bob')
    expect(tab.getItem(THIS_AUCTION)).toBe('Bob')
    tab.setItem(THIS_AUCTION, '')
    expect(tab.getItem(THIS_AUCTION)).toBe('')
  })

  it('keeps the role saved in another auction when this one cannot be saved', () => {
    const { broken, openTab } = startBrowser()
    openTab().setItem(OTHER_AUCTION, 'Cat')
    broken.writes = true
    const tab = openTab()
    tab.setItem(THIS_AUCTION, 'Ann')

    expect(tab.getItem(OTHER_AUCTION)).toBe('Cat')
    expect(tab.getItem(THIS_AUCTION)).toBe('Ann')
  })

  it('saves again once storage recovers, and then follows what is saved', () => {
    const { broken, openTab } = startBrowser()
    const tab = openTab()
    broken.writes = true
    tab.setItem(THIS_AUCTION, 'Ann')
    broken.writes = false
    tab.setItem(THIS_AUCTION, 'Bob')

    expect(openTab().getItem(THIS_AUCTION)).toBe('Bob')
    openTab().setItem(THIS_AUCTION, 'Cat')
    expect(tab.getItem(THIS_AUCTION)).toBe('Cat')
  })

  it('keeps an unsaved role in one auction when another auction saves', () => {
    const { broken, openTab } = startBrowser()
    const tab = openTab()
    broken.writes = true
    tab.setItem(THIS_AUCTION, 'Ann')
    broken.writes = false
    tab.setItem(OTHER_AUCTION, 'Cat')

    expect(tab.getItem(THIS_AUCTION)).toBe('Ann')
  })

  it('reads as blank while reading fails, and as saved afterwards', () => {
    const { broken, openTab } = startBrowser()
    const tab = openTab()
    tab.setItem(THIS_AUCTION, 'Ann')
    broken.reads = true
    expect(tab.getItem(THIS_AUCTION)).toBeNull()

    broken.reads = false
    expect(tab.getItem(THIS_AUCTION)).toBe('Ann')
  })

  it('lasts until a reload when the browser refuses access to storage', () => {
    const { broken, openTab } = startBrowser()
    broken.access = true
    const tab = openTab()
    expect(tab.getItem(THIS_AUCTION)).toBeNull()
    tab.setItem(THIS_AUCTION, 'Ann')

    expect(tab.getItem(THIS_AUCTION)).toBe('Ann')
    expect(openTab().getItem(THIS_AUCTION)).toBeNull()
  })
})
