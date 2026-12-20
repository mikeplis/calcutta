import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { expect, test } from './fixtures'

test('a slow poll cannot roll back Refresh on this page or a new device', async ({ profiles, request }, info) => {
  const { first, second, spectator } = profiles
  const host = process.env.FIRESTORE_EMULATOR_HOST
  if (!host || !/^127\.0\.0\.1:\d+$/.test(host)) throw new Error('Requires local Firestore')
  const output = execFileSync(process.execPath, [
    'scripts/fill-auction.ts', '2', '2026', '--emulator', host, '--origin', process.env.BROWSER_TEST_URL!,
  ], { encoding: 'utf8' })
  const link = output.match(/Auction link: (\S+)/)?.[1]
  if (!link) throw new Error('Missing filled auction link')
  const stored = `http://${host}/v1/projects/demo-calcutta/databases/(default)/documents/results/2026`
  const reset = await request.patch(stored, { data: { fields: {} } })
  expect(reset.ok()).toBe(true)
  let release!: () => void
  const pause = new Promise<void>(resolve => { release = resolve })
  let ordinary = 0
  let forced = 0
  let offline = false
  await first.route('**/api/bracket-feed/2026*', async route => {
    if (new URL(route.request().url()).searchParams.has('fresh')) {
      forced++
      if (offline) return route.abort()
      return route.fallback()
    }
    if (++ordinary > 1) {
      await pause
    }
    await route.fulfill({ path: resolve('src/results/fixtures/feed-2026-mid-round1-live.json') })
  })
  await first.clock.install()
  await first.goto(link)
  await expect(first.getByText('Still alive (60)')).toBeVisible()
  await spectator.route('**/api/bracket-feed/2026*', route => {
    ordinary++
    return route.abort()
  })
  await spectator.goto(link)
  await expect(spectator.getByText('Still alive (60)')).toBeVisible()
  expect(ordinary).toBe(1)
  const poll = first.waitForRequest('**/api/bracket-feed/2026')
  // Jump once. A second jump during the five-minute read can time out Firestore's transport.
  await first.clock.fastForward(11 * 60_000)
  await poll
  const refresh = first.getByRole('button', { name: 'Refresh' })
  await refresh.click()
  await expect(first.getByText('Michigan won the tournament.')).toBeVisible()
  expect(forced).toBe(1)
  const response = first.waitForResponse(response => response.url().endsWith('/bracket-feed/2026'))
  release()
  await (await response).finished()
  await second.route('**/api/bracket-feed/2026*', route => route.abort())
  await second.goto(link)
  for (const page of [second, first]) {
    await expect(page.getByText('Michigan won the tournament.')).toBeVisible()
    await expect(page.locator('summary').first()).toContainText('Dad')
    await expect(page.locator('section').filter({ hasText: 'Champion owner' })).toContainText('Dad')
  }
  await first.screenshot({ path: info.outputPath('standings.png') })
  offline = true
  await refresh.click()
  await expect(first.getByText(/Results could not be fetched.*last stored, from just now/)).toBeVisible()
  await expect(first.getByText('Michigan won the tournament.')).toBeVisible()
  await first.screenshot({ path: info.outputPath('offline.png') })
  offline = false
  const correction = { winner: { stringValue: 'uconn' }, loser: { stringValue: 'michigan' } }
  const saved = await request.patch(stored + '?updateMask.fieldPaths=corrections', {
    data: { fields: { corrections: { mapValue: { fields: { '701': { mapValue: { fields: correction } } } } } } },
  })
  expect(saved.ok()).toBe(true)
  await refresh.click()
  await expect(first.getByText('UConn won the tournament.')).toBeVisible()
  expect(forced).toBe(3)
  await first.screenshot({ path: info.outputPath('corrected.png') })
  await request.patch(stored, { data: { fields: {} } })
})
