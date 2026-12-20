import { expect, startAuction, test } from './fixtures'

test('the admin acts for Ada, then bids as Bea', async ({ profiles }, info) => {
  const { admin, first, second, spectator } = profiles
  await startAuction(profiles)
  await expect(admin.getByRole('heading', { name: 'Acting as Ada' })).toBeVisible()
  await expect(spectator.getByText('Right to open')).toBeVisible()
  await expect(spectator.getByRole('spinbutton')).toHaveCount(0)
  for (const [role, page] of Object.entries({ admin, first, spectator })) {
    await page.screenshot({ path: info.outputPath(role + '.png') })
  }

  let reads = 0
  admin.on('request', request => {
    if (request.url().includes(':batchGet') && request.method() === 'POST') reads++
  })
  await admin.getByRole('button', { name: 'Open for Ada' }).click()
  await expect(second.getByText('Ada bid $1, entered by the admin', { exact: true })).toBeVisible()
  expect(reads).toBe(1)
  await admin.getByRole('button', { name: 'I am Bea' }).click()
  await admin.getByRole('button', { name: 'Bid', exact: true }).click()
  for (const page of [first, admin]) {
    await page.reload()
    await expect(page.getByText('Bea bid $2', { exact: true })).toBeVisible()
    await expect(page.getByText('Ada bid $1, entered by the admin', { exact: true })).toBeVisible()
  }
  await spectator.getByText('Bea bid $2', { exact: true }).scrollIntoViewIfNeeded()
  await spectator.screenshot({ path: info.outputPath('history.png') })
})

test('an admin retry cannot transfer a bid to the next player', async ({ profiles }) => {
  const { admin, first, second, spectator } = profiles
  await startAuction(profiles)
  await spectator.getByRole('button', { name: /Are you a player/ }).click()
  await spectator.getByRole('button', { name: 'I am Ada' }).click()
  await expect(spectator.getByRole('spinbutton')).toBeVisible()

  const held = admin.waitForRequest('**/*:commit')
  let release!: () => void
  const pause = new Promise<void>(resolve => { release = resolve })
  await admin.route('**/*:commit', async route => {
    await pause
    await route.continue()
  }, { times: 1 })
  await admin.getByRole('spinbutton').fill('7')
  await admin.getByRole('button', { name: 'Open for Ada' }).click()
  await held
  await first.getByRole('button', { name: 'Open', exact: true }).click()
  await expect(spectator.getByText('Ada bid $1', { exact: true })).toBeVisible()

  const retry = admin.waitForResponse(response => response.url().endsWith(':commit') && response.ok())
  release()
  await retry
  for (const page of [admin, first, second, spectator]) {
    await page.reload()
    await expect(page.getByText('Ada bid $1', { exact: true })).toBeVisible()
    await expect(page.getByText(/bid \$7/)).toHaveCount(0)
  }
  await expect(second.getByRole('spinbutton')).toHaveValue('2')
})
