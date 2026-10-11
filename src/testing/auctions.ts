// Auctions for the emulator tests (seam 2): one that has just been created,
// and one that has started with two players at the table.

import { connectDevice, type AuctionDetails, type OpenView } from '../connection/connection'
import { startDevice, type Device } from './devices'
import { auctionOn } from './watching'

/** What an auction is created with unless the test says otherwise. */
export const PLIS_FAMILY: AuctionDetails = { name: 'Plis family', startingBalance: 100, tournamentYear: 2026 }

/** A new auction, created on `device`, which is its admin. */
export async function createdAuction(device: Device = startDevice(), details: AuctionDetails = PLIS_FAMILY) {
  const connection = connectDevice(device)
  const created = await connection.createAuction(details)
  if (!created.ok) throw new Error(created.reason)
  return { device, connection, auctionId: created.auctionId, adminKey: created.adminKey }
}

/** A new auction, open on the device that created it, which is its admin. */
export async function auctionOnAdminDevice(details: AuctionDetails = PLIS_FAMILY) {
  const { device, connection, auctionId, adminKey } = await createdAuction(startDevice(), details)
  return { auctionId, adminKey, adminDevice: device, onAdminDevice: connection.openAuction(auctionId) }
}

/**
 * A started auction of the 2026 lots with Dad then Mike in the rotation, each
 * on a device of their own, and the device the admin created it on.
 */
export async function auctionWithDadAndMike(startingBalance = 100) {
  const admin = await auctionOnAdminDevice({ ...PLIS_FAMILY, startingBalance })
  const onDadsDevice = connectDevice(startDevice()).openAuction(admin.auctionId)
  const onMikesDevice = connectDevice(startDevice()).openAuction(admin.auctionId)
  await onDadsDevice.join('Dad')
  await onMikesDevice.join('Mike')
  await admin.onAdminDevice.submit({ type: 'started' })
  const [dad, mike] = (await auctionOn(admin.onAdminDevice, (view) => view.auction.stage === 'bidding')).auction.players
  return { ...admin, onDadsDevice, onMikesDevice, dad, mike }
}

/** True of a device that has seen this many bids and passes. */
export const turnsTaken = (count: number) => (view: OpenView) =>
  view.auction.history.filter((entry) => entry.type !== 'sold').length === count

/** The players a device sees, by name, in rotation order. */
export function names(view: OpenView): string[] {
  return view.auction.players.map((player) => player.name)
}
