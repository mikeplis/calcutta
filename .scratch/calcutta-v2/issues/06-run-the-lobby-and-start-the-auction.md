# 06: Run the lobby and start the auction

**What to build:** The admin manages who is in and starts the auction. After Start nobody can join and the rotation is fixed. Covers spec stories 17, 18, 21 to 23.

**Blocked by:** 02

**Status:** resolved

- [x] The admin can add a player by name. That player sits in the rotation like any other and needs no device.
- [x] The admin can remove a player while in the lobby.
- [x] Only an admin device shows these controls and the Start button.
- [x] Start is available once at least two players are in.
- [x] After Start, a join, add or remove is refused.
- [x] After Start, every device moves from the lobby to the auction page, which may be a placeholder in this ticket.
- [x] A device with no memory that opens the link after Start is told the auction has started, and can choose an existing player or watch.
- [x] Rules tests cover add, remove, Start with fewer than two players, and every action refused after Start.
- [x] An emulator test covers Start reaching every device.
