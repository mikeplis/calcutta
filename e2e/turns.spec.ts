import { expect, startAuction, test } from './fixtures'

for (const [width, height] of [[320, 568], [390, 844]]) {
  test(`a sole opener gets a fresh turn at ${width}px`, async ({ profiles, request }) => {
    const { first, second, admin } = profiles
    for (const page of [second, admin]) {
      await page.setViewportSize({ width, height })
      await page.addInitScript(() => {
        const start = OscillatorNode.prototype.start
        OscillatorNode.prototype.start = function (when) {
          performance.mark('note')
          start.call(this, when)
        }
      })
    }
    const player = 'Beatrice Longlastname-Worthington'
    await startAuction(profiles, player)
    await first.getByRole('spinbutton').fill('1000')
    await first.getByRole('button', { name: 'Open', exact: true }).click()
    const draft = second.getByRole('spinbutton')
    await draft.fill('9')
    await expect(admin.getByRole('heading', { name: 'Acting as ' + player })).toBeVisible()
    await second.setViewportSize({ width, height: height - 260 })
    await draft.scrollIntoViewIfNeeded()
    await expect(draft).toBeInViewport()
    await expect(draft).toHaveValue('9')
    const acting = admin.getByRole('heading', { name: 'Acting as ' + player })
    await admin.setViewportSize({ width, height: height - 260 })
    await acting.scrollIntoViewIfNeeded()
    await expect(acting).toBeInViewport()
    for (const name of ['Open', 'Pass']) {
      const button = second.getByRole('button', { name, exact: true })
      await button.scrollIntoViewIfNeeded()
      await expect(button).toBeInViewport()
    }
    await second.setViewportSize({ width, height })
    await expect(second.getByText('Lot 2 of 52', { exact: false })).toBeVisible()
    const notes = () => second.evaluate(() => performance.getEntriesByName('note').length)
    const before = await notes()
    await second.getByRole('button', { name: 'Pass', exact: true }).click()
    await expect(second.getByRole('heading', { name: 'East 12/13', level: 3 })).toBeVisible()
    await expect.poll(notes).toBe(before + 2)
    await expect(draft).toHaveValue('1', { timeout: 1500 })
    await draft.fill('8')

    // Change the title in the emulator so we can see a second snapshot of the same turn arrive.
    const host = process.env.FIRESTORE_EMULATOR_HOST
    if (!host || !/^127\.0\.0\.1:\d+$/.test(host)) throw new Error('Requires local Firestore')
    const id = new URL(second.url()).pathname.split('/').pop()
    const url = `http://${host}/v1/projects/demo-calcutta/databases/(default)/documents/auctions/${id}`
    const { fields } = await (await request.get(url)).json()
    fields.actions.arrayValue.values[0].mapValue.fields.name.stringValue = 'Updated title'
    expect((await request.patch(url, { data: { fields } })).ok()).toBe(true)
    await expect(second.getByRole('heading', { name: 'Updated title' })).toBeVisible()
    await expect(draft).toHaveValue('8')
    expect(await notes()).toBe(before + 2)

    await admin.getByRole('button', { name: /Undo Beatrice.*pass/ }).click()
    await expect(second.getByText(/The admin undid/)).toBeVisible()
    await expect(draft).toHaveValue('1')
    await expect.poll(notes).toBe(before + 4)
    expect(await admin.evaluate(() => performance.getEntriesByName('note').length)).toBe(0)
    for (const page of [admin, second]) {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
  })
}
