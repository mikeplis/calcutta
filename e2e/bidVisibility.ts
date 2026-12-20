import type { Locator, Page } from '@playwright/test'
import { expect } from './fixtures'

export const SAMPLES = 30

export async function bidVisibility(button: Locator, bidder: Page, observer: Page, amount: number) {
  await button.evaluate(element => {
    element.addEventListener('click', () => performance.mark('sent'), { once: true })
  })
  await observer.evaluate(expected => {
    const changed = new MutationObserver(() => {
      const bid = document.querySelector('dd')
      if (bid?.textContent?.startsWith(expected) && bid.getClientRects().length) {
        performance.mark('received')
        changed.disconnect()
      }
    })
    changed.observe(document.body, { childList: true, subtree: true, characterData: true })
  }, '$' + amount + ' ')
  await button.click()
  await expect(observer.locator('dd').first()).toContainText('$' + amount + ' ')
  const [sent, received] = await Promise.all([
    bidder.evaluate(() => performance.timeOrigin + performance.getEntriesByName('sent').at(-1)!.startTime),
    observer.evaluate(() => performance.timeOrigin + performance.getEntriesByName('received').at(-1)!.startTime),
  ])
  return received - sent
}

export function checkLatency(label: string, samples: number[], budget: number) {
  expect(samples).toHaveLength(SAMPLES)
  samples.sort((a, b) => a - b)
  console.log(label, `in ms (${SAMPLES} sorted samples)`, samples.map(ms => ms.toFixed(1)).join(', '))
  expect(samples[0]).toBeGreaterThan(0)
  expect(samples[Math.ceil(samples.length * 0.95) - 1]).toBeLessThanOrEqual(budget)
}
