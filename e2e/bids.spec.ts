import { expect, startAuction, test } from './fixtures'

test('the other player sees each bid within the local latency budget', async ({ profiles }) => {
  await startAuction(profiles)
  const samples: number[] = []
  let { first: bidder, second: observer } = profiles
  for (let amount = 1; amount <= 31; amount++) {
    const button = bidder.getByRole('button', { name: amount === 1 ? 'Open' : 'Bid', exact: true })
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
    await expect(observer.locator('dd').first()).toHaveText(`$${amount} ${amount % 2 ? 'Ada' : 'Bea'}`)
    const [sent, received] = await Promise.all([
      bidder.evaluate(() => performance.timeOrigin + performance.getEntriesByName('sent').at(-1)!.startTime),
      observer.evaluate(() => performance.timeOrigin + performance.getEntriesByName('received').at(-1)!.startTime),
    ])
    if (amount > 1) samples.push(received - sent)
    ;[bidder, observer] = [observer, bidder]
  }
  samples.sort((a, b) => a - b)
  console.log('Bid visibility in ms (30 sorted samples)', samples.map(ms => ms.toFixed(1)).join(', '))
  expect(samples[0]).toBeGreaterThan(0)
  expect(samples[28]).toBeLessThanOrEqual(1000)
})
