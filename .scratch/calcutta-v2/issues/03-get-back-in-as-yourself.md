# 03: Get back in as yourself

**What to build:** A player or admin who leaves and returns is never locked out. A device remembers who it is for each auction. A device with no memory asks and takes the answer at face value. This follows ADR 0002. Nothing about devices is stored in the auction, and there are no claims, locks or presence tracking. Covers spec stories 8, 24 to 35.

**Blocked by:** 02

**Status:** resolved

- [x] After a reload, or after closing and reopening the link, a player is back in as themselves with no prompt.
- [x] A device with no memory of the auction, opening the link in the lobby, sees the join form, the list of existing players to choose from, and a choice to watch.
- [x] Choosing an existing player writes that choice to the device and changes nothing in the auction.
- [x] Two devices can be the same player at once.
- [x] A player can change which player their device is.
- [x] A spectator sees the lobby and has no way to act.
- [x] The admin stays the admin after a reload.
- [x] Opening the admin link on any device makes that device the admin for that auction.
- [x] A recent auctions page lists the auctions this device has visited, with name and date, and opens them.
- [x] Emulator tests cover each of these: reopen with memory intact, reopen with empty memory and choose a player, two devices as one player, and the admin link on a second device.
