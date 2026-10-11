# 10: Acting as a player

**What to build:** The admin bids or passes for the player whose turn it is, with controls that cannot be mistaken for the admin's own. Combined with admin-added players, this lets one person run a whole auction alone. Covers spec stories 80 to 86.

**Blocked by:** 07

**Status:** resolved

- [x] When it is another player's turn, an admin device shows bid and pass controls labelled with that player's name, such as "Bid for Dave" and "Pass for Dave".
- [x] Those controls are styled differently from a player's own controls, in colour and in wording.
- [x] On the admin's own turn as a player, the admin sees the same controls as any player.
- [x] There is no mode to switch on or off.
- [x] The bid or pass counts as the named player's and records that the admin entered it.
- [x] The history shows which actions the admin entered.
- [x] A non-admin device never shows controls for another player.
- [x] An admin who is not a player can act as every player.
- [x] Rules tests cover an admin-entered bid and pass and how the history reports them.
- [x] An emulator test runs an auction of three admin-added players to completion from one admin device.
