import { afterEach, describe, expect, it } from 'vitest'
import { shutDownDevices, startDevice } from '../testing/devices'
import { auctionOn } from '../testing/watching'
import { connectDevice, type OpenAuction, type OpenView } from './connection'

afterEach(shutDownDevices)

/** A new auction, open on the device that created it, which is its admin. */
async function auctionOnAdminDevice() {
  const connection = connectDevice(startDevice())
  const result = await connection.createAuction({ name: 'Plis family', startingBalance: 100, tournamentYear: 2026 })
  if (!result.ok) throw new Error(result.reason)
  return { auctionId: result.auctionId, onAdminDevice: connection.openAuction(result.auctionId) }
}

/** The same auction on a device that has never seen it. */
function onNewDevice(auctionId: string): OpenAuction {
  return connectDevice(startDevice()).openAuction(auctionId)
}

function names(view: OpenView): string[] {
  return view.auction.players.map((player) => player.name)
}

const has = (count: number) => (view: OpenView) => view.auction.players.length === count
const bidding = (view: OpenView) => view.auction.stage === 'bidding'

describe('the admin adding a player by name', () => {
  it('puts the player in the rotation on every device, and makes no device that player', async () => {
    const { auctionId, onAdminDevice } = await auctionOnAdminDevice()
    const onMikesDevice = onNewDevice(auctionId)
    await onMikesDevice.join('Mike')

    expect(await onAdminDevice.submit({ type: 'added', name: 'Grandma' })).toEqual({ ok: true })

    const seenByAdmin = await auctionOn(onAdminDevice, has(2))
    const seenByMike = await auctionOn(onMikesDevice, has(2))
    expect(names(seenByAdmin)).toEqual(['Mike', 'Grandma'])
    expect(seenByMike.auction).toEqual(seenByAdmin.auction)
    expect(seenByAdmin.auction.players[1].balance).toBe(100)
    expect(seenByAdmin.me.player).toBeNull()
    expect(seenByMike.me.player?.name).toBe('Mike')
  })

  it('is refused, with the reason, when the name is already in use', async () => {
    const { auctionId, onAdminDevice } = await auctionOnAdminDevice()
    await onNewDevice(auctionId).join('Mike')

    expect(await onAdminDevice.submit({ type: 'added', name: 'mike' })).toEqual({
      ok: false,
      reason: 'Someone called Mike has already joined. Choose a different name.',
    })
  })

  it('leaves a device that joins afterwards as the player it joined as', async () => {
    const { auctionId, onAdminDevice } = await auctionOnAdminDevice()
    await onAdminDevice.submit({ type: 'added', name: 'Grandma' })
    const onMikesDevice = onNewDevice(auctionId)

    await onMikesDevice.join('Mike')

    const seenByMike = await auctionOn(onMikesDevice, (view) => view.me.player !== null)
    expect(names(seenByMike)).toEqual(['Grandma', 'Mike'])
    expect(seenByMike.me.player?.name).toBe('Mike')
  })
})

describe('the admin removing a player in the lobby', () => {
  it('takes the player out on every device, and the removed device is no longer a player', async () => {
    const { auctionId, onAdminDevice } = await auctionOnAdminDevice()
    const onDadsDevice = onNewDevice(auctionId)
    const onTyposDevice = onNewDevice(auctionId)
    await onDadsDevice.join('Dad')
    await onTyposDevice.join('Mikee')
    const mikee = (await auctionOn(onAdminDevice, has(2))).auction.players[1]

    expect(await onAdminDevice.submit({ type: 'removed', playerId: mikee.id })).toEqual({ ok: true })

    for (const device of [onAdminDevice, onDadsDevice, onTyposDevice]) {
      expect(names(await auctionOn(device, has(1)))).toEqual(['Dad'])
    }
    expect((await auctionOn(onTyposDevice, has(1))).me.player).toBeNull()
    expect((await auctionOn(onDadsDevice, has(1))).me.player?.name).toBe('Dad')
  })

  it('lets the removed device join again under another name', async () => {
    const { auctionId, onAdminDevice } = await auctionOnAdminDevice()
    const onMikesDevice = onNewDevice(auctionId)
    await onMikesDevice.join('Mikee')
    const mikee = (await auctionOn(onAdminDevice, has(1))).auction.players[0]
    await onAdminDevice.submit({ type: 'removed', playerId: mikee.id })

    expect(await onMikesDevice.join('Mike')).toEqual({ ok: true })

    const seenByMike = await auctionOn(onMikesDevice, (view) => view.me.player !== null)
    expect(names(seenByMike)).toEqual(['Mike'])
    expect(seenByMike.me.player?.name).toBe('Mike')
  })
})

describe('a device that is not the admin', () => {
  it('cannot add a player, remove a player or start the auction', async () => {
    const { auctionId, onAdminDevice } = await auctionOnAdminDevice()
    const onDadsDevice = onNewDevice(auctionId)
    const onMikesDevice = onNewDevice(auctionId)
    await onDadsDevice.join('Dad')
    await onMikesDevice.join('Mike')
    const dad = (await auctionOn(onMikesDevice, has(2))).auction.players[0]
    const refusal = { ok: false, reason: 'Only the admin can do that.' }

    expect(await onMikesDevice.submit({ type: 'added', name: 'Grandma' })).toEqual(refusal)
    expect(await onMikesDevice.submit({ type: 'removed', playerId: dad.id })).toEqual(refusal)
    expect(await onMikesDevice.submit({ type: 'started' })).toEqual(refusal)

    // The admin's Start lands on the lobby as it was: still two players, still open.
    expect(await onAdminDevice.submit({ type: 'started' })).toEqual({ ok: true })
    expect(names(await auctionOn(onAdminDevice, bidding))).toEqual(['Dad', 'Mike'])
  })
})

describe('starting the auction', () => {
  it('is refused, with the reason, while fewer than two players are in', async () => {
    const { auctionId, onAdminDevice } = await auctionOnAdminDevice()
    await onNewDevice(auctionId).join('Dad')

    expect(await onAdminDevice.submit({ type: 'started' })).toEqual({
      ok: false,
      reason: 'At least two players must be in before the auction can start.',
    })
  })

  it('moves every device from the lobby to bidding, with the same rotation and each still who it was', async () => {
    const { auctionId, onAdminDevice } = await auctionOnAdminDevice()
    const onDadsDevice = onNewDevice(auctionId)
    const onMikesDevice = onNewDevice(auctionId)
    const onSpectatorsDevice = onNewDevice(auctionId)
    await onDadsDevice.join('Dad')
    await onMikesDevice.join('Mike')
    await onAdminDevice.submit({ type: 'added', name: 'Grandma' })
    const everyDevice = [onAdminDevice, onDadsDevice, onMikesDevice, onSpectatorsDevice]
    for (const device of everyDevice) {
      expect((await auctionOn(device, has(3))).auction.stage).toBe('lobby')
    }

    expect(await onAdminDevice.submit({ type: 'started' })).toEqual({ ok: true })

    for (const device of everyDevice) {
      const seen = await auctionOn(device, bidding)
      expect(names(seen)).toEqual(['Dad', 'Mike', 'Grandma'])
    }
    expect((await auctionOn(onDadsDevice, bidding)).me.player?.name).toBe('Dad')
    expect((await auctionOn(onMikesDevice, bidding)).me.player?.name).toBe('Mike')
    expect((await auctionOn(onSpectatorsDevice, bidding)).me.player).toBeNull()
    expect((await auctionOn(onAdminDevice, bidding)).me).toMatchObject({ player: null, isAdmin: true })
  })

  it('lets the admin start an auction they are also a player in', async () => {
    const { auctionId, onAdminDevice } = await auctionOnAdminDevice()
    await onAdminDevice.join('Dad')
    await onNewDevice(auctionId).join('Mike')

    expect(await onAdminDevice.submit({ type: 'started' })).toEqual({ ok: true })

    const seen = await auctionOn(onAdminDevice, bidding)
    expect(seen.me).toMatchObject({ isAdmin: true })
    expect(seen.me.player?.name).toBe('Dad')
  })
})

describe('after Start', () => {
  async function startedAuction() {
    const { auctionId, onAdminDevice } = await auctionOnAdminDevice()
    const onDadsDevice = onNewDevice(auctionId)
    const onMikesDevice = onNewDevice(auctionId)
    await onDadsDevice.join('Dad')
    await onMikesDevice.join('Mike')
    const started = await onAdminDevice.submit({ type: 'started' })
    if (!started.ok) throw new Error(started.reason)
    return { auctionId, onAdminDevice, onDadsDevice, onMikesDevice }
  }

  const closed = { ok: false, reason: 'The auction has started. Nobody can join or leave now.' }

  it('refuses a join, says why, and leaves the latecomer’s device as no player', async () => {
    const { auctionId } = await startedAuction()
    const onLatecomersDevice = onNewDevice(auctionId)

    expect(await onLatecomersDevice.join('Aunt Sue')).toEqual(closed)

    const seen = await auctionOn(onLatecomersDevice, bidding)
    expect(names(seen)).toEqual(['Dad', 'Mike'])
    expect(seen.me.player).toBeNull()
  })

  it('refuses the admin adding or removing a player, or starting again', async () => {
    const { onAdminDevice } = await startedAuction()
    const dad = (await auctionOn(onAdminDevice, bidding)).auction.players[0]

    expect(await onAdminDevice.submit({ type: 'added', name: 'Grandma' })).toEqual(closed)
    expect(await onAdminDevice.submit({ type: 'removed', playerId: dad.id })).toEqual(closed)
    expect(await onAdminDevice.submit({ type: 'started' })).toEqual({
      ok: false,
      reason: 'The auction has already started.',
    })
  })

  it('refuses a join that reaches the auction at the same moment as Start, or lets it in before', async () => {
    const { auctionId, onAdminDevice } = await auctionOnAdminDevice()
    await onNewDevice(auctionId).join('Dad')
    await onNewDevice(auctionId).join('Mike')
    const onLatecomersDevice = onNewDevice(auctionId)

    const [started, joined] = await Promise.all([
      onAdminDevice.submit({ type: 'started' }),
      onLatecomersDevice.join('Aunt Sue'),
    ])

    expect(started).toEqual({ ok: true })
    const seenByAdmin = await auctionOn(onAdminDevice, bidding)
    const seenByLatecomer = await auctionOn(onLatecomersDevice, bidding)
    if (joined.ok) {
      expect(names(seenByAdmin)).toEqual(['Dad', 'Mike', 'Aunt Sue'])
      expect(seenByLatecomer.me.player?.name).toBe('Aunt Sue')
    } else {
      expect(joined).toEqual(closed)
      expect(names(seenByAdmin)).toEqual(['Dad', 'Mike'])
      expect(seenByLatecomer.me.player).toBeNull()
    }
  })

  it('shows a device with no memory the started auction and its players, and lets it be one of them', async () => {
    const { auctionId } = await startedAuction()
    const onNewPhone = onNewDevice(auctionId)

    const atFirst = await auctionOn(onNewPhone, bidding)
    expect(names(atFirst)).toEqual(['Dad', 'Mike'])
    expect(atFirst.me).toEqual({ player: null, isSpectator: false, isAdmin: false, adminKey: null })

    onNewPhone.choosePlayer(atFirst.auction.players[1].id)

    const afterChoosing = await auctionOn(onNewPhone, (view) => view.me.player !== null)
    expect(afterChoosing.me.player).toEqual(atFirst.auction.players[1])
    expect(afterChoosing.auction).toEqual(atFirst.auction)
  })

  it('leaves the device that already was a player as that player when another device chooses the same one', async () => {
    const { auctionId, onMikesDevice } = await startedAuction()
    const onNewPhone = onNewDevice(auctionId)
    const mike = (await auctionOn(onNewPhone, bidding)).auction.players[1]

    onNewPhone.choosePlayer(mike.id)

    expect((await auctionOn(onNewPhone, (view) => view.me.player !== null)).me.player?.name).toBe('Mike')
    expect((await auctionOn(onMikesDevice, bidding)).me.player?.name).toBe('Mike')
  })
})
