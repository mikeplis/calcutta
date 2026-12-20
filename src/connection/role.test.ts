import { describe, expect, it } from 'vitest'
import { auctionFrom, type Action, type Auction } from '../rules/auction'
import { bid, id, LOTS, table } from '../testing/table'
import { roleOf, type Remembered } from './role'

const KEY = 'the-key-made-with-the-auction'

// Dad, Mike and Sue, with Dad to open the first lot.
const atStart = auctionFrom(table(3), LOTS)
const [dad, mike, sue] = atStart.players
// Dad has bid, so it is Mike's turn.
const mikesTurn = auctionFrom([...table(3), bid('Dad', 5)], LOTS)
const complete = auctionFrom([...table(2), bid('Dad', 100)], LOTS.slice(0, 1))
// Everyone is in and the admin has not pressed Start.
const inTheLobby = table(3).slice(0, -1)
const lobby = auctionFrom(inTheLobby, LOTS)

/** The role of a device that remembers only what is given. */
const role = (auction: Auction, remembers: Partial<Remembered> = {}) =>
  roleOf({ playerId: null, spectator: false, adminKey: null, ...remembers }, auction, KEY)

describe('what a device is', () => {
  it('is nobody when it remembers nothing', () => {
    expect(role(atStart)).toMatchObject({ player: null, isSpectator: false, isAdmin: false, adminKey: null })
  })

  it('is the player it remembers, as that player stands now', () => {
    const sold = auctionFrom([...table(2), bid('Dad', 100)], LOTS)

    expect(role(sold, { playerId: id('Dad') }).player).toMatchObject({ name: 'Dad', balance: 0 })
  })

  it('is nobody once the admin has removed the player it remembers', () => {
    const removed: Action = { type: 'removed', playerId: id('Mike') }
    const withoutMike = auctionFrom([...inTheLobby, removed], LOTS)

    expect(role(withoutMike, { playerId: id('Mike') })).toMatchObject({ player: null, mustChooseWhoYouAre: true })
  })

  it('is a spectator when it chose to watch', () => {
    expect(role(atStart, { spectator: true })).toMatchObject({ player: null, isSpectator: true })
  })

  it('is never a spectator and a player at once', () => {
    expect(role(atStart, { spectator: true, playerId: id('Dad') })).toMatchObject({ player: dad, isSpectator: false })
  })

  it('is the admin when it holds the auction’s own key, whether or not it is also a player or watching', () => {
    const admin = { isAdmin: true, adminKey: KEY }

    expect(role(atStart, { adminKey: KEY })).toMatchObject({ ...admin, player: null, isSpectator: false })
    expect(role(atStart, { adminKey: KEY, playerId: id('Dad') })).toMatchObject({ ...admin, player: dad })
    expect(role(atStart, { adminKey: KEY, spectator: true })).toMatchObject({ ...admin, isSpectator: true })
  })

  it('is not the admin when the key it remembers is another, and is not given that key back', () => {
    expect(role(atStart, { adminKey: 'another-key', playerId: id('Mike') })).toMatchObject({
      player: mike,
      isAdmin: false,
      adminKey: null,
    })
  })
})

describe('who a device takes the turn for', () => {
  const takerOn = (auction: Auction, remembers: Partial<Remembered>) => role(auction, remembers).turnTaker

  it('is the player it is, on their turn', () => {
    expect(takerOn(atStart, { playerId: id('Dad') })).toEqual({ player: dad, byAdmin: false })
  })

  it('is nobody on another player’s turn', () => {
    expect(takerOn(atStart, { playerId: id('Mike') })).toBeNull()
    expect(takerOn(atStart, { playerId: id('Sue') })).toBeNull()
  })

  it('is nobody on a device that is no player, whether it was asked or is watching', () => {
    expect(takerOn(atStart, {})).toBeNull()
    expect(takerOn(atStart, { spectator: true })).toBeNull()
  })

  it('is the player whose turn it is, on an admin device that is another player', () => {
    expect(takerOn(atStart, { playerId: id('Mike'), adminKey: KEY })).toEqual({ player: dad, byAdmin: true })
  })

  it('is the admin’s own player as themselves on their own turn', () => {
    expect(takerOn(atStart, { playerId: id('Dad'), adminKey: KEY })).toEqual({ player: dad, byAdmin: false })
  })

  it('follows the turn, so the admin acts as each player as it comes round', () => {
    const [, mikeNow] = mikesTurn.players

    expect(takerOn(mikesTurn, { playerId: id('Dad'), adminKey: KEY })).toEqual({ player: mikeNow, byAdmin: true })
    expect(takerOn(mikesTurn, { playerId: id('Mike'), adminKey: KEY })).toEqual({ player: mikeNow, byAdmin: false })
  })

  it('is every player in turn on an admin device that is not a player, even one that is watching', () => {
    expect(takerOn(atStart, { adminKey: KEY })).toEqual({ player: dad, byAdmin: true })
    expect(takerOn(mikesTurn, { adminKey: KEY })).toMatchObject({ player: { name: 'Mike' }, byAdmin: true })
    expect(takerOn(atStart, { adminKey: KEY, spectator: true })).toEqual({ player: dad, byAdmin: true })
  })

  it('is nobody but its own player on a device with a key that is not the auction’s', () => {
    expect(takerOn(atStart, { adminKey: 'another-key' })).toBeNull()
    expect(takerOn(atStart, { adminKey: 'another-key', playerId: id('Mike') })).toBeNull()
    expect(takerOn(atStart, { adminKey: 'another-key', playerId: id('Dad') })).toEqual({ player: dad, byAdmin: false })
  })

  it('is nobody when no lot is up', () => {
    expect(complete.stage).toBe('complete')
    for (const auction of [lobby, complete]) {
      expect(takerOn(auction, { playerId: id('Dad'), adminKey: KEY })).toBeNull()
    }
  })
})

describe('whether it is this device’s own turn', () => {
  it('is so for the player whose turn it is, the admin included', () => {
    expect(role(atStart, { playerId: id('Dad') }).isMyTurn).toBe(true)
    expect(role(atStart, { playerId: id('Dad'), adminKey: KEY }).isMyTurn).toBe(true)
  })

  it('is not so for an admin who can only take the turn for someone else', () => {
    expect(role(atStart, { playerId: id('Mike'), adminKey: KEY }).isMyTurn).toBe(false)
    expect(role(atStart, { adminKey: KEY }).isMyTurn).toBe(false)
  })

  it('is not so for any other device, or when no lot is up', () => {
    expect(role(atStart, { playerId: sue.id }).isMyTurn).toBe(false)
    expect(role(atStart).isMyTurn).toBe(false)
    expect(role(lobby).isMyTurn).toBe(false)
    expect(role(complete, { playerId: id('Dad') }).isMyTurn).toBe(false)
  })
})

describe('whether a device is asked which player it is', () => {
  const asked = (auction: Auction, remembers: Partial<Remembered> = {}) => role(auction, remembers).mustChooseWhoYouAre

  it('is so for a device that is nobody, in the lobby and after Start', () => {
    expect(asked(lobby)).toBe(true)
    expect(asked(atStart)).toBe(true)
    expect(asked(atStart, { adminKey: 'another-key' })).toBe(true)
  })

  it('is not so for a player or a spectator', () => {
    for (const auction of [lobby, atStart]) {
      expect(asked(auction, { playerId: id('Dad') })).toBe(false)
      expect(asked(auction, { spectator: true })).toBe(false)
    }
  })

  it('is so in the lobby for an admin who is not a player, and not after Start', () => {
    expect(asked(lobby, { adminKey: KEY })).toBe(true)
    expect(asked(atStart, { adminKey: KEY })).toBe(false)
  })

  it('is not so for an admin who is a player or has chosen to watch', () => {
    expect(asked(lobby, { adminKey: KEY, playerId: id('Dad') })).toBe(false)
    expect(asked(lobby, { adminKey: KEY, spectator: true })).toBe(false)
  })

  it('is not so for anyone once the auction is complete', () => {
    expect(asked(complete)).toBe(false)
  })
})
