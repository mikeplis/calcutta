import { expect, startAuction, test } from './fixtures'

test('a player returns and buys the first lot', async ({ profiles }) => {
  const { first, second, spectator } = profiles
  await startAuction(profiles)
  await first.reload()
  await first.getByRole('button', { name: 'Open', exact: true }).click()
  await expect(second.locator('dd').first()).toHaveText('$1 Ada')
  await second.getByRole('button', { name: 'Pass', exact: true }).click()
  await expect(spectator.getByText(/Lot 2 of 52/)).toBeVisible()
  await expect(first.getByRole('button', { name: 'Open', exact: true })).toBeVisible()
  await expect(first.getByText('You are in as Ada · $999 left')).toBeVisible()
  await expect(spectator.getByText('No bid yet')).toBeVisible()
  await expect(spectator.getByRole('button', { name: /^(Open|Bid|Pass)$/ })).toHaveCount(0)
})
