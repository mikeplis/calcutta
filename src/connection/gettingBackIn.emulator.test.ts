import { afterEach, describe, expect, it } from 'vitest'
import { shutDownDevices, startDevice } from '../testing/devices'
import { auctionOn, seenOn } from '../testing/watching'
import { connectDevice, type OpenView } from './connection'

afterEach(shutDownDevices)

const details = { name: 'Plis family', startingBalance: 100, tournamentYear: 2026 }

async function createdAuction(device = startDevice(), auctionDetails = details) {
  const connection = connectDevice(device)
  const result = await connection.createAuction(auctionDetails)
  if (!result.ok) throw new Error(result.reason)
  return { device, connection, auctionId: result.auctionId, adminKey: result.adminKey }
}

/** A device that opened the auction link and joined under `name`. */
async function joinedDevice(auctionId: string, name: string) {
  const device = startDevice()
  const joined = await connectDevice(device).openAuction(auctionId).join(name)
  if (!joined.ok) throw new Error(joined.reason)
  return device
}

function names(view: OpenView): string[] {
  return view.auction.players.map((player) => player.name)
}

const hasPlayers = (count: number) => (view: OpenView) => view.auction.players.length === count
const isSomeone = (view: OpenView) => view.me.player !== null

describe('reopening the auction link on a device that remembers', () => {
  it('puts a player back in as themselves without asking', async () => {
    const { auctionId } = await createdAuction()
    await joinedDevice(auctionId, 'Dad')
    const mikesPhone = await joinedDevice(auctionId, 'Mike')

    // A reload, or closing the tab and opening the link again.
    const reopened = connectDevice(mikesPhone).openAuction(auctionId)

    const lobby = await auctionOn(reopened, hasPlayers(2))
    expect(lobby.me.player).toEqual({ id: lobby.auction.players[1].id, name: 'Mike', balance: 100, lots: [] })
    expect(lobby.me.isSpectator).toBe(false)
    expect(names(lobby)).toEqual(['Dad', 'Mike'])
  })

  it('keeps the admin the admin, still holding the admin key', async () => {
    const { device, auctionId, adminKey } = await createdAuction()

    const reopened = connectDevice(device).openAuction(auctionId)

    const lobby = await auctionOn(reopened)
    expect(lobby.me).toMatchObject({ isAdmin: true, adminKey })
  })

  it('keeps an admin who joined both the admin and that player', async () => {
    const { device, connection, auctionId, adminKey } = await createdAuction()
    await connection.openAuction(auctionId).join('Dad')

    const reopened = connectDevice(device).openAuction(auctionId)

    const lobby = await auctionOn(reopened, hasPlayers(1))
    expect(lobby.me).toMatchObject({ isAdmin: true, adminKey })
    expect(lobby.me.player?.name).toBe('Dad')
  })

  it('keeps a spectator a spectator', async () => {
    const { auctionId } = await createdAuction()
    const television = startDevice()
    connectDevice(television).openAuction(auctionId).watch()

    const reopened = connectDevice(television).openAuction(auctionId)

    const lobby = await auctionOn(reopened)
    expect(lobby.me).toEqual({ player: null, isSpectator: true, isAdmin: false, adminKey: null })
  })
})

describe('opening the auction link on a device with no memory of it', () => {
  it('shows the players already in and treats the device as nobody yet', async () => {
    const { auctionId } = await createdAuction()
    await joinedDevice(auctionId, 'Dad')
    await joinedDevice(auctionId, 'Mike')

    const onNewPhone = connectDevice(startDevice()).openAuction(auctionId)

    const lobby = await auctionOn(onNewPhone, hasPlayers(2))
    expect(names(lobby)).toEqual(['Dad', 'Mike'])
    expect(lobby.me).toEqual({ player: null, isSpectator: false, isAdmin: false, adminKey: null })
  })

  it('makes the device the player it chooses, and changes nothing in the auction', async () => {
    const { connection, auctionId } = await createdAuction()
    const onAdminDevice = connection.openAuction(auctionId)
    await joinedDevice(auctionId, 'Dad')
    await joinedDevice(auctionId, 'Mike')
    const before = await auctionOn(onAdminDevice, hasPlayers(2))
    const onNewPhone = connectDevice(startDevice()).openAuction(auctionId)
    const asked = await auctionOn(onNewPhone, hasPlayers(2))

    onNewPhone.choosePlayer(asked.auction.players[1].id)

    const chosen = await auctionOn(onNewPhone, isSomeone)
    expect(chosen.me.player).toEqual(before.auction.players[1])
    expect(chosen.me.player?.name).toBe('Mike')
    expect(chosen.auction).toEqual(before.auction)
    // A later join lands on top of an auction the choice left untouched.
    await joinedDevice(auctionId, 'Aunt Sue')
    const after = await auctionOn(onAdminDevice, hasPlayers(3))
    expect(after.auction.players.slice(0, 2)).toEqual(before.auction.players)
    expect(names(after)).toEqual(['Dad', 'Mike', 'Aunt Sue'])
  })

  it('remembers the chosen player the next time the link is opened', async () => {
    const { auctionId } = await createdAuction()
    await joinedDevice(auctionId, 'Mike')
    const newPhone = startDevice()
    const onNewPhone = connectDevice(newPhone).openAuction(auctionId)
    const asked = await auctionOn(onNewPhone, hasPlayers(1))
    onNewPhone.choosePlayer(asked.auction.players[0].id)

    const reopened = connectDevice(newPhone).openAuction(auctionId)

    expect((await auctionOn(reopened, isSomeone)).me.player?.name).toBe('Mike')
  })

  it('makes the device a spectator when it chooses to watch, and changes nothing in the auction', async () => {
    const { connection, auctionId } = await createdAuction()
    await joinedDevice(auctionId, 'Mike')
    const onTelevision = connectDevice(startDevice()).openAuction(auctionId)
    await auctionOn(onTelevision, hasPlayers(1))

    onTelevision.watch()

    const watching = await auctionOn(onTelevision, (view) => view.me.isSpectator)
    expect(watching.me).toEqual({ player: null, isSpectator: true, isAdmin: false, adminKey: null })
    expect(names(watching)).toEqual(['Mike'])
    const seenByAdmin = await auctionOn(connection.openAuction(auctionId), hasPlayers(1))
    expect(seenByAdmin.auction).toEqual(watching.auction)
  })
})

describe('two devices as the same player', () => {
  it('are both that player at once, and neither puts the other out', async () => {
    const { auctionId } = await createdAuction()
    const phone = await joinedDevice(auctionId, 'Mike')
    const onPhone = connectDevice(phone).openAuction(auctionId)
    const onLaptop = connectDevice(startDevice()).openAuction(auctionId)
    const asked = await auctionOn(onLaptop, hasPlayers(1))

    onLaptop.choosePlayer(asked.auction.players[0].id)

    const seenOnLaptop = await auctionOn(onLaptop, isSomeone)
    const seenOnPhone = await auctionOn(onPhone, isSomeone)
    expect(seenOnLaptop.me.player).toEqual(seenOnPhone.me.player)
    expect(names(seenOnPhone)).toEqual(['Mike'])

    // Something else happening in the auction leaves both of them in.
    await joinedDevice(auctionId, 'Dad')
    expect((await auctionOn(onPhone, hasPlayers(2))).me.player?.name).toBe('Mike')
    expect((await auctionOn(onLaptop, hasPlayers(2))).me.player?.name).toBe('Mike')
    // And the phone is still Mike after a reload.
    const phoneReloaded = connectDevice(phone).openAuction(auctionId)
    expect((await auctionOn(phoneReloaded, hasPlayers(2))).me.player?.name).toBe('Mike')
  })
})

describe('changing which player a device is', () => {
  it('lets a device that chose the wrong player choose another', async () => {
    const { auctionId } = await createdAuction()
    await joinedDevice(auctionId, 'Dad')
    await joinedDevice(auctionId, 'Mike')
    const phone = startDevice()
    const onPhone = connectDevice(phone).openAuction(auctionId)
    const [dad, mike] = (await auctionOn(onPhone, hasPlayers(2))).auction.players
    onPhone.choosePlayer(dad.id)

    onPhone.choosePlayer(mike.id)

    expect((await auctionOn(onPhone, (view) => view.me.player?.id === mike.id)).me.player?.name).toBe('Mike')
    const reopened = connectDevice(phone).openAuction(auctionId)
    expect((await auctionOn(reopened, isSomeone)).me.player?.name).toBe('Mike')
  })

  it('lets a device go back to being asked, and leaves the player it was in the auction', async () => {
    const { auctionId } = await createdAuction()
    const phone = await joinedDevice(auctionId, 'Mike')
    const onPhone = connectDevice(phone).openAuction(auctionId)
    await auctionOn(onPhone, isSomeone)

    onPhone.chooseAgain()

    const asked = await auctionOn(onPhone, (view) => view.me.player === null)
    expect(asked.me).toEqual({ player: null, isSpectator: false, isAdmin: false, adminKey: null })
    expect(names(asked)).toEqual(['Mike'])
  })

  it('lets a spectator become a player after all', async () => {
    const { auctionId } = await createdAuction()
    await joinedDevice(auctionId, 'Mike')
    const onTelevision = connectDevice(startDevice()).openAuction(auctionId)
    const asked = await auctionOn(onTelevision, hasPlayers(1))
    onTelevision.watch()

    onTelevision.choosePlayer(asked.auction.players[0].id)

    const chosen = await auctionOn(onTelevision, isSomeone)
    expect(chosen.me.isSpectator).toBe(false)
    expect(chosen.me.player?.name).toBe('Mike')
  })

  it('keeps an admin the admin whatever they choose', async () => {
    const { connection, auctionId, adminKey } = await createdAuction()
    const onAdminDevice = connection.openAuction(auctionId)
    await onAdminDevice.join('Dad')
    await auctionOn(onAdminDevice, isSomeone)

    onAdminDevice.chooseAgain()
    onAdminDevice.watch()

    const watching = await auctionOn(onAdminDevice, (view) => view.me.isSpectator)
    expect(watching.me).toEqual({ player: null, isSpectator: true, isAdmin: true, adminKey })
  })
})

describe('opening the admin link', () => {
  it('makes a second device the admin of that auction, and leaves the first one the admin too', async () => {
    const { connection, auctionId, adminKey } = await createdAuction()
    const laptop = startDevice()

    const onLaptop = connectDevice(laptop).openAuction(auctionId, adminKey)

    const seenOnLaptop = await auctionOn(onLaptop, (view) => view.me.isAdmin)
    expect(seenOnLaptop.me).toEqual({ player: null, isSpectator: false, isAdmin: true, adminKey })
    expect((await auctionOn(connection.openAuction(auctionId))).me.isAdmin).toBe(true)
  })

  it('leaves the device the admin when it later opens the plain auction link', async () => {
    const { auctionId, adminKey } = await createdAuction()
    const laptop = startDevice()
    await auctionOn(connectDevice(laptop).openAuction(auctionId, adminKey), (view) => view.me.isAdmin)

    const reopened = connectDevice(laptop).openAuction(auctionId)

    expect((await auctionOn(reopened)).me).toMatchObject({ isAdmin: true, adminKey })
  })

  it('makes a device that is already a player the admin as well', async () => {
    const { auctionId, adminKey } = await createdAuction()
    const phone = await joinedDevice(auctionId, 'Mike')
    const connection = connectDevice(phone)
    await auctionOn(connection.openAuction(auctionId), isSomeone)

    const onPhone = connection.openAuction(auctionId, adminKey)

    const lobby = await auctionOn(onPhone, (view) => view.me.isAdmin)
    expect(lobby.me.player?.name).toBe('Mike')
    expect(lobby.me.adminKey).toBe(adminKey)
  })

  it('does not make a device the admin when the key is not the one made with the auction', async () => {
    const { auctionId } = await createdAuction()
    const other = await createdAuction()

    const onDevice = connectDevice(startDevice()).openAuction(auctionId, other.adminKey)

    await joinedDevice(auctionId, 'Mike')
    const lobby = await auctionOn(onDevice, hasPlayers(1))
    expect(lobby.me).toEqual({ player: null, isSpectator: false, isAdmin: false, adminKey: null })
  })

  it('does not cost an admin their place when they open a link with a wrong key', async () => {
    const { device, auctionId, adminKey } = await createdAuction()

    const reopened = connectDevice(device).openAuction(auctionId, 'not-the-key')

    await joinedDevice(auctionId, 'Mike')
    expect((await auctionOn(reopened, hasPlayers(1))).me).toMatchObject({ isAdmin: true, adminKey })
  })

  it('makes the device the admin of that auction only', async () => {
    const family = await createdAuction()
    const work = await createdAuction(startDevice(), { ...details, name: 'Work friends' })
    const laptop = connectDevice(startDevice())
    await auctionOn(laptop.openAuction(family.auctionId, family.adminKey), (view) => view.me.isAdmin)

    const workLobby = await auctionOn(laptop.openAuction(work.auctionId))

    expect(workLobby.me.isAdmin).toBe(false)
  })
})

describe('the recent auctions of a device', () => {
  it('are empty on a device that has visited none', () => {
    expect(connectDevice(startDevice()).recentAuctions()).toEqual([])
  })

  it('list each auction the device has opened, with its name and when, most recent first', async () => {
    const family = await createdAuction()
    const work = await createdAuction(startDevice(), { ...details, name: 'Work friends' })
    let time = Date.UTC(2026, 2, 15, 19, 0)
    const connection = connectDevice({ ...startDevice(), now: () => time })

    await auctionOn(connection.openAuction(family.auctionId))
    time = Date.UTC(2026, 2, 16, 20, 30)
    await auctionOn(connection.openAuction(work.auctionId))

    expect(connection.recentAuctions()).toEqual([
      { auctionId: work.auctionId, name: 'Work friends', visitedAt: Date.UTC(2026, 2, 16, 20, 30) },
      { auctionId: family.auctionId, name: 'Plis family', visitedAt: Date.UTC(2026, 2, 15, 19, 0) },
    ])
  })

  it('are still there after a reload, and lead back to the auction as the same player', async () => {
    const { auctionId } = await createdAuction()
    const phone = await joinedDevice(auctionId, 'Mike')
    await auctionOn(connectDevice(phone).openAuction(auctionId))

    const reloaded = connectDevice(phone)
    const [recent] = reloaded.recentAuctions()

    expect(recent).toMatchObject({ auctionId, name: 'Plis family' })
    const lobby = await auctionOn(reloaded.openAuction(recent.auctionId), isSomeone)
    expect(lobby.me.player?.name).toBe('Mike')
  })

  it('list an auction once however often it is opened, moved to the top', async () => {
    const family = await createdAuction()
    const work = await createdAuction(startDevice(), { ...details, name: 'Work friends' })
    let time = 1000
    const phone = { ...startDevice(), now: () => time }

    await auctionOn(connectDevice(phone).openAuction(family.auctionId))
    time = 2000
    await auctionOn(connectDevice(phone).openAuction(work.auctionId))
    time = 3000
    await auctionOn(connectDevice(phone).openAuction(family.auctionId))

    expect(connectDevice(phone).recentAuctions()).toEqual([
      { auctionId: family.auctionId, name: 'Plis family', visitedAt: 3000 },
      { auctionId: work.auctionId, name: 'Work friends', visitedAt: 2000 },
    ])
  })

  it('include an auction the device created', async () => {
    const { connection, auctionId } = await createdAuction({ ...startDevice(), now: () => 5000 })

    expect(connection.recentAuctions()).toEqual([{ auctionId, name: 'Plis family', visitedAt: 5000 }])
  })

  it('leave out a link that led to no auction', async () => {
    const connection = connectDevice(startDevice())

    await seenOn(connection.openAuction('no-such-auction'), (view) => view.status === 'missing')

    expect(connection.recentAuctions()).toEqual([])
  })
})
