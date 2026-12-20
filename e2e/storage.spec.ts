import { expect, startAuction, test } from './fixtures'

test('a player can return when storage fills after startup', async ({ profiles }) => {
  await startAuction(profiles)
  const { spectator, second } = profiles
  const errors: string[] = []
  spectator.on('pageerror', error => errors.push(error.message))
  function refuseWrites() {
    Storage.prototype.setItem = () => { throw new DOMException('disk full', 'QuotaExceededError') }
  }
  await spectator.evaluate(refuseWrites)
  await spectator.addInitScript(refuseWrites)

  const chooseAda = async () => {
    await spectator.getByRole('button', { name: /Are you a player/ }).click()
    await spectator.getByRole('button', { name: 'I am Ada' }).click()
    await expect(spectator.getByRole('spinbutton')).toBeEnabled()
  }
  await chooseAda()
  await spectator.reload()
  await chooseAda()
  await spectator.getByRole('button', { name: 'Open', exact: true }).click()
  await expect(second.getByText('Ada bid $1', { exact: true })).toBeVisible()
  expect(errors).toEqual([])
})
