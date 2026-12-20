import { afterEach, describe, expect, it } from 'vitest'
import { connectDevice } from '../connection/connection'
import { auctionFrom } from '../rules/auction'
import { shutDownDevices, startDevice } from '../testing/devices'
import { LOTS_2026 } from '../testing/lots'
import { auctionOn } from '../testing/watching'
import { fillAuction, filledAuction } from './fillAuction'

afterEach(shutDownDevices)

describe('filling an auction through the connection', () => {
  it('leaves an auction that any other device opens complete, with every lot sold', async () => {
    const steps: [number, number][] = []
    const filled = await fillAuction(connectDevice(startDevice()), { players: 4, tournamentYear: 2026 }, (done, of) =>
      steps.push([done, of]),
    )

    const onAnotherDevice = connectDevice(startDevice()).openAuction(filled.auctionId)
    const { auction, me } = await auctionOn(onAnotherDevice)

    expect(auction.stage).toBe('complete')
    expect(auction.tournamentYear).toBe(2026)
    expect(auction.players.map((player) => player.name)).toEqual(['Dad', 'Mike', 'Sue', 'Bob'])
    expect(auction.sold.map((lot) => lot.lotId)).toEqual(LOTS_2026)
    // Every turn was stored for the player it was planned for, as entered by the admin.
    const planned = filledAuction({ players: 4, tournamentYear: 2026, lots: LOTS_2026 })
    expect(auction).toEqual(auctionFrom(planned, LOTS_2026))
    // Every stored action counted: none was refused or lost on the way in.
    expect(auction.history.filter((entry) => entry.type !== 'sold')).toHaveLength(filled.actions - 6)
    expect(steps.at(-1)).toEqual([filled.actions, filled.actions])
    expect(me.isAdmin).toBe(false)
  }, 120_000)

  it('gives back the key that makes a device the admin of the auction', async () => {
    const filled = await fillAuction(connectDevice(startDevice()), { players: 2, tournamentYear: 2026 })

    const onAdminLink = connectDevice(startDevice()).openAuction(filled.auctionId, filled.adminKey)

    expect((await auctionOn(onAdminLink)).me.isAdmin).toBe(true)
  }, 120_000)

  it('refuses a tournament year the app has no bracket for, and creates nothing', async () => {
    const device = connectDevice(startDevice())

    await expect(fillAuction(device, { players: 4, tournamentYear: 1999 })).rejects.toThrow('no bracket for 1999')
    expect(device.recentAuctions()).toEqual([])
  })
})
