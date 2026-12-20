import { expect, test as base, type Page } from '@playwright/test'
import { resolve } from 'node:path'

export { expect }
export type Profiles = Record<'admin' | 'first' | 'second' | 'spectator', Page>

export const test = base.extend<{ profiles: Profiles }>({
  profiles: async ({ browser, baseURL }, run) => {
    const unexpected = new Set<string>()
    async function open() {
      const page = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } })
      await page.route('**/*', async route => {
        const url = new URL(route.request().url())
        if (url.origin === baseURL && url.pathname === '/api/bracket-feed/2026') {
          return route.fulfill({ path: resolve('src/results/fixtures/feed-2026-complete.json') })
        }
        if (url.origin === baseURL || url.origin === 'http://' + process.env.FIRESTORE_EMULATOR_HOST) {
          return route.continue()
        }
        if (route.request().resourceType() !== 'image') unexpected.add(url.origin)
        return route.abort()
      })
      return page
    }
    const [admin, first, second, spectator] = await Promise.all([open(), open(), open(), open()])
    const profiles = { admin, first, second, spectator }
    try {
      await run(profiles)
      expect([...unexpected]).toEqual([])
    } finally {
      await Promise.all(Object.values(profiles).map(page => page.close()))
    }
  },
})

export async function startAuction({ admin, first, second, spectator }: Profiles, secondName = 'Bea') {
  await admin.goto('/')
  await admin.getByLabel('Auction name').fill('Family auction')
  await admin.getByLabel(/Starting balance/).fill('1000')
  await admin.getByRole('button', { name: 'Create auction' }).click()
  await expect(admin).toHaveURL(/\/a\/[^?]+$/)
  const link = admin.url()
  for (const [page, name] of [[first, 'Ada'], [second, secondName]] as const) {
    await page.goto(link)
    await page.getByLabel('Your name').fill(name)
    await page.getByRole('button', { name: 'Join', exact: true }).click()
    await expect(page.getByText('You are in as ' + name)).toBeVisible()
  }
  await spectator.goto(link)
  await spectator.getByRole('button', { name: 'Watch' }).click()
  await expect(spectator.getByText(/You are watching/)).toBeVisible()
  await admin.getByRole('button', { name: 'Start the auction' }).click()
  await admin.getByRole('button', { name: 'Start now' }).click()
  await expect(first.getByRole('button', { name: 'Open', exact: true })).toBeVisible()
}
