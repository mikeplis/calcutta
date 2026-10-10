import { afterEach, describe, expect, it } from 'vitest'
import { shutDownDevices, startDevice } from '../testing/devices'
import { auctionOn, seenOn } from '../testing/watching'
import { connectDevice } from './connection'

afterEach(shutDownDevices)

const details = { name: 'Plis family', startingBalance: 100, tournamentYear: 2026 }

async function createdAuction(connection = connectDevice(startDevice()), auctionDetails = details) {
  const result = await connection.createAuction(auctionDetails)
  if (!result.ok) throw new Error(result.reason)
  return { connection, auctionId: result.auctionId, adminKey: result.adminKey }
}

function names(view: { auction: { players: { name: string }[] } }): string[] {
  return view.auction.players.map((player) => player.name)
}

describe('creating an auction', () => {
  it('lets a second device open the link and see the empty lobby', async () => {
    const { auctionId } = await createdAuction()
    const visitor = connectDevice(startDevice())

    const lobby = await auctionOn(visitor.openAuction(auctionId))

    expect(lobby.auction).toEqual({
      name: 'Plis family',
      startingBalance: 100,
      tournamentYear: 2026,
      stage: 'lobby',
      players: [],
      bidding: null,
      sold: [],
      history: [],
      lastUndone: null,
    })
  })

  it('makes the creating device the admin, holding the admin key, without making it a player', async () => {
    const { connection, auctionId, adminKey } = await createdAuction()

    const lobby = await auctionOn(connection.openAuction(auctionId))

    expect(lobby.me).toEqual({ player: null, isSpectator: false, isAdmin: true, adminKey })
  })

  it('leaves a device that only opened the link as neither admin nor player', async () => {
    const { auctionId } = await createdAuction()
    const visitor = connectDevice(startDevice())

    const lobby = await auctionOn(visitor.openAuction(auctionId))

    expect(lobby.me).toEqual({ player: null, isSpectator: false, isAdmin: false, adminKey: null })
  })

  it('is refused, with the reason, when the auction has no name', async () => {
    const connection = connectDevice(startDevice())

    expect(await connection.createAuction({ ...details, name: '' })).toEqual({
      ok: false,
      reason: 'Give the auction a name.',
    })
  })

  it('gives every auction its own link and its own admin key', async () => {
    const connection = connectDevice(startDevice())
    const first = await createdAuction(connection)
    const second = await createdAuction(connection)

    expect(second.auctionId).not.toBe(first.auctionId)
    expect(second.adminKey).not.toBe(first.adminKey)
  })
})

describe('opening a link to an auction that does not exist', () => {
  it('says the auction is missing', async () => {
    const visitor = connectDevice(startDevice())

    const view = await seenOn(visitor.openAuction('no-such-auction'), (seen) => seen.status !== 'loading')

    expect(view).toEqual({ status: 'missing' })
  })
})

describe('joining the lobby', () => {
  it('shows the new player on the joining device and on the device that created the auction', async () => {
    const { connection, auctionId } = await createdAuction()
    const onAdminDevice = connection.openAuction(auctionId)
    const onPlayerDevice = connectDevice(startDevice()).openAuction(auctionId)
    await auctionOn(onPlayerDevice)

    expect(await onPlayerDevice.join('Mike')).toEqual({ ok: true })

    const hasMike = (lobby: { auction: { players: unknown[] } }) => lobby.auction.players.length === 1
    const seenByAdmin = await auctionOn(onAdminDevice, hasMike)
    const seenByPlayer = await auctionOn(onPlayerDevice, hasMike)
    expect(names(seenByAdmin)).toEqual(['Mike'])
    expect(seenByPlayer.auction).toEqual(seenByAdmin.auction)
  })

  it('makes the joining device that player, with the starting balance, and nobody else', async () => {
    const { connection, auctionId } = await createdAuction()
    const onAdminDevice = connection.openAuction(auctionId)
    const onPlayerDevice = connectDevice(startDevice()).openAuction(auctionId)

    await onPlayerDevice.join('Mike')

    const seenByPlayer = await auctionOn(onPlayerDevice, (lobby) => lobby.me.player !== null)
    const seenByAdmin = await auctionOn(onAdminDevice, (lobby) => lobby.auction.players.length === 1)
    expect(seenByPlayer.me.player).toMatchObject({ name: 'Mike', balance: 100 })
    expect(seenByPlayer.me.player).toEqual(seenByPlayer.auction.players[0])
    expect(seenByPlayer.me.isAdmin).toBe(false)
    expect(seenByAdmin.me.player).toBeNull()
  })

  it('lists players in the order they joined on every device', async () => {
    const { connection, auctionId } = await createdAuction()
    const onAdminDevice = connection.openAuction(auctionId)
    const onDadsDevice = connectDevice(startDevice()).openAuction(auctionId)
    const onMikesDevice = connectDevice(startDevice()).openAuction(auctionId)
    const onSuesDevice = connectDevice(startDevice()).openAuction(auctionId)

    await onDadsDevice.join('Dad')
    await onMikesDevice.join('Mike')
    await onSuesDevice.join('Aunt Sue')

    for (const device of [onAdminDevice, onDadsDevice, onMikesDevice, onSuesDevice]) {
      const lobby = await auctionOn(device, (seen) => seen.auction.players.length === 3)
      expect(names(lobby)).toEqual(['Dad', 'Mike', 'Aunt Sue'])
    }
  })

  it('lets the admin join through the same form and stay the admin', async () => {
    const { connection, auctionId, adminKey } = await createdAuction()
    const onAdminDevice = connection.openAuction(auctionId)

    await onAdminDevice.join('Dad')

    const lobby = await auctionOn(onAdminDevice, (seen) => seen.me.player !== null)
    expect(lobby.me).toEqual({ player: lobby.auction.players[0], isSpectator: false, isAdmin: true, adminKey })
    expect(lobby.me.player?.name).toBe('Dad')
  })

  it('refuses a name already in use, says why, and leaves the lobby and the device as they were', async () => {
    const { auctionId } = await createdAuction()
    const onFirstDevice = connectDevice(startDevice()).openAuction(auctionId)
    const onSecondDevice = connectDevice(startDevice()).openAuction(auctionId)
    await onFirstDevice.join('Mike')

    expect(await onSecondDevice.join('Mike')).toEqual({
      ok: false,
      reason: 'Someone called Mike has already joined. Choose a different name.',
    })

    await onSecondDevice.join('Michael')
    const lobby = await auctionOn(onSecondDevice, (seen) => seen.me.player !== null)
    expect(names(lobby)).toEqual(['Mike', 'Michael'])
    expect(lobby.me.player?.name).toBe('Michael')
  })

  it('lets only one of two devices that join with the same name at the same moment in', async () => {
    const { connection, auctionId } = await createdAuction()
    const onFirstDevice = connectDevice(startDevice()).openAuction(auctionId)
    const onSecondDevice = connectDevice(startDevice()).openAuction(auctionId)

    const results = await Promise.all([onFirstDevice.join('Mike'), onSecondDevice.join('Mike')])

    expect(results.filter((result) => result.ok)).toHaveLength(1)
    expect(results.find((result) => !result.ok)).toEqual({
      ok: false,
      reason: 'Someone called Mike has already joined. Choose a different name.',
    })
    await connectDevice(startDevice()).openAuction(auctionId).join('Dad')
    const lobby = await auctionOn(connection.openAuction(auctionId), (seen) => seen.auction.players.length === 2)
    expect(names(lobby)).toEqual(['Mike', 'Dad'])
  })

  it('lets in every one of several devices that join with different names at the same moment', async () => {
    const { connection, auctionId } = await createdAuction()
    const joiners = ['Dad', 'Mike', 'Aunt Sue', 'Priya'].map((name) => ({
      name,
      auction: connectDevice(startDevice()).openAuction(auctionId),
    }))

    const results = await Promise.all(joiners.map(({ name, auction }) => auction.join(name)))

    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }, { ok: true }])
    const lobby = await auctionOn(connection.openAuction(auctionId), (seen) => seen.auction.players.length === 4)
    expect(names(lobby).sort()).toEqual(['Aunt Sue', 'Dad', 'Mike', 'Priya'])
    for (const { name, auction } of joiners) {
      const seen = await auctionOn(auction, (view) => view.auction.players.length === 4)
      expect(seen.me.player?.name).toBe(name)
    }
  })

  it('cannot be done in an auction that does not exist', async () => {
    const visitor = connectDevice(startDevice())

    expect(await visitor.openAuction('no-such-auction').join('Mike')).toEqual({
      ok: false,
      reason: 'This auction does not exist.',
    })
  })
})

describe('two auctions created separately', () => {
  it('share no players, and a device is a player or admin only where it joined or created', async () => {
    const family = await createdAuction()
    const work = await createdAuction(connectDevice(startDevice()), {
      name: 'Work friends',
      startingBalance: 250,
      tournamentYear: 2026,
    })
    const mike = connectDevice(startDevice())

    await mike.openAuction(family.auctionId).join('Mike')

    const workLobbyForMike = await auctionOn(mike.openAuction(work.auctionId))
    expect(workLobbyForMike.auction).toMatchObject({ name: 'Work friends', startingBalance: 250, players: [] })
    expect(workLobbyForMike.me).toEqual({ player: null, isSpectator: false, isAdmin: false, adminKey: null })

    const workLobbyForFamilyAdmin = await auctionOn(family.connection.openAuction(work.auctionId))
    expect(workLobbyForFamilyAdmin.me.isAdmin).toBe(false)

    // The name is taken in the family auction only.
    expect(await mike.openAuction(work.auctionId).join('Mike')).toEqual({ ok: true })
    const hasPlayers = (seen: { auction: { players: unknown[] } }) => seen.auction.players.length > 0
    const familyLobby = await auctionOn(family.connection.openAuction(family.auctionId), hasPlayers)
    const workLobby = await auctionOn(work.connection.openAuction(work.auctionId), hasPlayers)
    expect(names(familyLobby)).toEqual(['Mike'])
    expect(names(workLobby)).toEqual(['Mike'])
    expect(workLobby.auction.players[0].balance).toBe(250)
  })
})
