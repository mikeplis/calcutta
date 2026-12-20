import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import type { Bracket } from '../src/bracket/bracket'
import { expect, startAuction, test } from './fixtures'

// `bracketFor` needs Vite, so the lots come straight from the year's file.
const bracket = JSON.parse(
  readFileSync(new URL('../src/bracket/years/2026.json', import.meta.url), 'utf8'),
) as Bracket
const LOT_NAMES = bracket.lots.map((lot) => `${lot.region} ${lot.seeds.join('/')}`)

type Name = 'Ada' | 'Bea'

const BUYERS = ['Ada', 'Bea', 'Bea', 'Ada'] as const
const FIRST_51 = LOT_NAMES.slice(0, 51).map((lot, index) => ({
  lot,
  owner: BUYERS[index % BUYERS.length],
  price: index % 2 === 0 ? 1 : 2,
}))

const MICHIGAN = 'Midwest 1'

const MICHIGAN_POINTS = 1 + 2 + 3 + 4 + 5 + 6
const SOLD_TO_BEA: Outcome = {
  michigan: { owner: 'Bea', price: 3 },
  leaderboard: [['Bea', 191 + MICHIGAN_POINTS], ['Ada', 200]],
  players: ['Ada $37 25 $963', 'Bea $42 27 $958'],
}
const RESOLD_TO_ADA: Outcome = {
  michigan: { owner: 'Ada', price: 5 },
  leaderboard: [['Ada', 200 + MICHIGAN_POINTS], ['Bea', 191]],
  players: ['Ada $42 26 $958', 'Bea $39 26 $961'],
}

interface Outcome {
  michigan: { owner: Name; price: number }
  leaderboard: [Name, number][]
  players: string[]
}

test('all 52 lots sell, and the last one is undone and sold again', async ({ profiles }) => {
  await startAuction(profiles)

  const { admin, first, second } = profiles
  const everyone = Object.entries(profiles)
  const pageOf: Record<Name, Page> = { Ada: first, Bea: second }
  expect(LOT_NAMES).toHaveLength(52)
  expect(LOT_NAMES.at(-1)).toBe(MICHIGAN)

  let opener: Name = 'Ada'
  for (const { lot, owner } of FIRST_51) {
    await test.step(`${lot} to ${owner}`, async () => {
      const other = opener === 'Ada' ? 'Bea' : 'Ada'
      await expect(currentLotHeading(pageOf[opener], lot)).toBeVisible()
      await bid(pageOf[opener], { minimum: 1, amount: 1 })
      if (owner === opener) {
        await pass(pageOf[other], { minimum: 2 })
      } else {
        await bid(pageOf[other], { minimum: 2, amount: 2 })
        await pass(pageOf[opener], { minimum: 3 })
      }
    })
    opener = owner
  }

  await test.step(`${MICHIGAN} to Bea`, async () => {
    await expect(currentLotHeading(second, MICHIGAN)).toBeVisible()
    await bid(second, { minimum: 1, amount: 3 })
    await pass(first, { minimum: 4 })
  })
  for (const [name, page] of everyone) {
    await test.step(`${name} sees Bea win`, () => expectOutcome(page, SOLD_TO_BEA))
  }

  const refresh = admin.waitForResponse(/\/api\/bracket-feed\/2026\?fresh=/)
  await admin.getByRole('button', { name: 'Refresh' }).click()
  expect((await refresh).ok()).toBe(true)
  await expect(admin.getByText('Results updated just now.')).toBeVisible()

  await admin.getByRole('button', { name: `Undo Ada's pass, which sold ${MICHIGAN} to Bea`, exact: true }).click()
  for (const [name, page] of everyone) {
    await test.step(`${name} sees the sale undone`, async () => {
      await expect(page.getByText(`The admin undid Ada's pass on ${MICHIGAN}.`)).toContainText(
        "the $3 is back in Bea's balance",
      )
      await expect(currentLotHeading(page, MICHIGAN)).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Sold lots (51)', exact: true })).toBeVisible()
      const players = section(page, 'Players').getByRole('button')
      await expect(players).toHaveText([/Ada.*25 lots.*\$963$/, /Bea.*26 lots.*\$961$/])
    })
  }

  await test.step(`${MICHIGAN} to Ada`, async () => {
    await bid(first, { minimum: 4, amount: 5 })
    await pass(second, { minimum: 6 })
  })
  for (const [name, page] of everyone) {
    await test.step(`${name} sees Ada win`, () => expectOutcome(page, RESOLD_TO_ADA))
  }
})

function currentLotHeading(page: Page, lot: string) {
  return page.getByRole('heading', { level: 2, name: lot, exact: true })
}

function section(page: Page, title: string) {
  return page.locator('section').filter({ has: page.getByRole('heading', { level: 2, name: title, exact: true }) })
}

function bidBox(page: Page, minimum: number) {
  return page.getByLabel(`Your bid · minimum $${minimum} ·`)
}

async function bid(page: Page, turn: { minimum: number; amount: number }) {
  await bidBox(page, turn.minimum).fill(String(turn.amount))
  await page.getByRole('button', { name: turn.minimum === 1 ? 'Open' : 'Bid', exact: true }).click()
}

async function pass(page: Page, turn: { minimum: number }) {
  await expect(bidBox(page, turn.minimum)).toBeVisible()
  await page.getByRole('button', { name: 'Pass', exact: true }).click()
}

async function expectOutcome(page: Page, outcome: Outcome) {
  const sales = [...FIRST_51, { lot: MICHIGAN, ...outcome.michigan }]
  const lots = section(page, 'Lots (52)').locator('tbody tr')
  await expect(lots.locator('td:nth-child(1) > div > span')).toHaveText(sales.map((sale) => sale.lot))
  await expect(lots.locator('td:nth-child(2)')).toHaveText(sales.map((sale) => sale.owner))
  await expect(lots.locator('td:nth-child(3)')).toHaveText(sales.map((sale) => `$${sale.price}`))

  for (const player of outcome.players) {
    await expect(section(page, 'Players').getByRole('row', { name: player, exact: true })).toBeVisible()
  }
  const standings = section(page, 'Leaderboard').locator('summary')
  await expect(standings).toHaveCount(outcome.leaderboard.length)
  for (const [index, [name, points]] of outcome.leaderboard.entries()) {
    await expect(standings.nth(index).locator('span:not([aria-hidden])')).toHaveText([String(index + 1), name, String(points)])
  }
  await expect(section(page, 'Champion owner').locator('p')).toHaveText([
    outcome.michigan.owner,
    'Michigan won the tournament.',
  ])
}
