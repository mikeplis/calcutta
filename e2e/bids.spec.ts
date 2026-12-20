import { bidVisibility, checkLatency, SAMPLES } from './bidVisibility'
import { expect, startAuction, test } from './fixtures'

test('the other player sees each bid within the local latency budget', async ({ profiles }) => {
  await startAuction(profiles)
  const samples: number[] = []
  let { first: bidder, second: observer } = profiles
  for (let amount = 1; amount <= SAMPLES + 1; amount++) {
    const button = bidder.getByRole('button', { name: amount === 1 ? 'Open' : 'Bid', exact: true })
    const elapsed = await bidVisibility(button, bidder, observer, amount)
    await expect(observer.locator('dd').first()).toHaveText(`$${amount} ${amount % 2 ? 'Ada' : 'Bea'}`)
    if (amount > 1) samples.push(elapsed)
    ;[bidder, observer] = [observer, bidder]
  }
  checkLatency('Bid visibility', samples, 1000)
})
