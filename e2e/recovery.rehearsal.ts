import type { Page } from '@playwright/test'
import { createServer } from 'vite'
import { adminLink, auctionLink } from '../src/connection/links'
import { bidVisibility, checkLatency, SAMPLES } from './bidVisibility'
import { expect, test, type Profiles } from './fixtures'

type Load = typeof import('./rehearsalLoad')
type Table = Awaited<ReturnType<Load['startLoad']>>
const BIDS = SAMPLES + 1
const SALES = SAMPLES + 1

async function takeSeat(page: Page, link: string, name: string) {
  await page.goto(link)
  await page.getByRole('button', { name: 'I am ' + name, exact: true }).click()
}

async function holdCommit(page: Page, submit: () => Promise<void>, during: () => Promise<void>) {
  const held = page.waitForRequest('**/*:commit')
  let release!: () => void
  const pause = new Promise<void>(resolve => { release = resolve })
  await page.route('**/*:commit', async route => {
    await pause
    await route.continue()
  }, { times: 1 })
  try {
    await submit()
    await held
    await during()
  } finally {
    release()
  }
}

async function openOffline({ first, admin, second }: Profiles, table: Table) {
  await first.context().setOffline(true)
  await Promise.all([admin.getByRole('button', { name: /^Open for / }).click(), table.advance()])
  await expect(second.locator('dd').first()).toContainText('$1 ')
  await expect(first.locator('dd').first()).toHaveText('No bid yet')
  await first.getByRole('spinbutton').fill('99')
  const attempt = first.waitForRequest('**/*:batchGet')
  await first.getByRole('button', { name: 'Open', exact: true }).click()
  await attempt
  await first.context().setOffline(false)
  await expect(first.locator('dd').first()).toContainText('$1 ')
  await expect(first.getByRole('spinbutton')).toHaveCount(0)
}

async function bidWhileAsleep(page: Page, bid: () => Promise<void>) {
  const session = await page.context().newCDPSession(page)
  await session.send('Debugger.enable')
  await page.getByRole('spinbutton').fill('98')
  await holdCommit(page, () => page.getByRole('button', { name: /^Bid for / }).click(), async () => {
    const paused = new Promise<void>(resolve => session.once('Debugger.paused', () => resolve()))
    const suspended = session.send('Runtime.evaluate', { expression: 'debugger' })
    await paused
    try {
      await bid()
    } finally {
      await session.send('Debugger.resume')
      await suspended
      await session.detach()
    }
  })
  await expect(page.getByRole('spinbutton')).toHaveValue('3')
}

async function bidUnderLoad({ first, second, admin, spectator: other }: Profiles, table: Table) {
  const personalBid = table.playerCount + 1
  const times: number[] = []
  for (let amount = 2; amount <= BIDS; amount++) {
    const bidder = amount === personalBid ? first : admin
    const submit = bidder.getByRole('button', { name: bidder === first ? /^Bid$/ : /^Bid for / })
    await expect(bidder.getByRole('spinbutton')).toHaveValue(String(amount))
    const bid = async () => {
      const [elapsed] = await Promise.all([bidVisibility(submit, bidder, second, amount), table.advance()])
      times.push(elapsed)
    }
    if (amount === 2) await bidWhileAsleep(other, bid)
    else await bid()
  }
  checkLatency('Bid visibility under load', times, 2000)
  const undo = (page: Page, price: number) =>
    page.getByRole('button', { name: /^Undo / }).filter({ hasText: '$' + price + ' bid' })
  await holdCommit(admin, () => undo(admin, BIDS).click(), async () => {
    await Promise.all([undo(other, BIDS).click(), table.advance()])
    await expect(other.locator('dd').first()).toContainText('$' + (BIDS - 1) + ' ')
  })
  await expect(undo(admin, BIDS - 1)).toBeEnabled()
  await admin.getByRole('button', { name: /^Bid for / }).click()
  await expect(first.locator('dd').first()).toContainText('$' + BIDS + ' ')
  return personalBid
}

async function reconnectAcrossSales({ first, admin, second }: Profiles, table: Table) {
  const pass = admin.getByRole('button', { name: /^Pass for / })
  for (let count = 1; count < table.playerCount - 1; count++) {
    await Promise.all([pass.click(), table.advance()])
  }
  const nextLot = 'Lot ' + (table.lotNumber + 1) + ' of 52'
  const high = first.locator('dd').first()
  const times: number[] = []
  for (let sale = 1; sale <= SALES; sale++) {
    if (sale > 1) await admin.getByRole('button', { name: /Undo .*which sold/ }).click()
    await expect(high).toContainText('$' + BIDS + ' ')
    await first.context().setOffline(true)
    await pass.click()
    await expect(second.getByText(nextLot, { exact: false })).toBeVisible()
    await expect(high).toContainText('$' + BIDS + ' ')
    const reconnect = async () => {
      const start = performance.now()
      await first.context().setOffline(false)
      await expect(first.getByText(nextLot, { exact: false })).toBeVisible({ timeout: 15_000 })
      await expect(high).toHaveText('No bid yet', { timeout: 15_000 })
      if (sale > 1) times.push(performance.now() - start)
    }
    await Promise.all([reconnect(), table.advance()])
  }
  await expect(admin.getByRole('button', { name: /^Open for / })).toBeEnabled()
  checkLatency('Reconnect across sale including sale display', times, 10_000)
}

test('recover a late turn while four other auctions keep bidding', async ({ profiles, baseURL }, info) => {
  if (!baseURL) throw new Error('Requires the isolated browser runner')
  const vite = await createServer({
    configFile: false, appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  let load: Load | undefined
  let table: Table | undefined
  try {
    load = await vite.ssrLoadModule('/e2e/rehearsalLoad.ts') as Load
    table = await load.startLoad()
    const { admin, first, second, spectator: other } = profiles
    const link = auctionLink(baseURL, table.auctionId)
    const privateLink = adminLink(baseURL, table.auctionId, table.adminKey)
    await Promise.all([
      admin.goto(privateLink), other.goto(privateLink),
      takeSeat(first, link, table.opener), takeSeat(second, link, table.nextPlayer),
    ])
    const lot = 'Lot ' + table.lotNumber + ' of 52'
    for (const page of Object.values(profiles)) await expect(page.getByText(lot, { exact: false })).toBeVisible()
    await openOffline(profiles, table)
    const personalBid = await bidUnderLoad(profiles, table)
    await reconnectAcrossSales(profiles, table)
    await table.verify(BIDS, personalBid, SALES)
  } catch (error) {
    if (table) await info.attach('auction-logs', { body: JSON.stringify(await table.logs()), contentType: 'application/json' })
    throw error
  } finally {
    await Promise.all([load?.stopLoad(), vite.close()])
  }
})
