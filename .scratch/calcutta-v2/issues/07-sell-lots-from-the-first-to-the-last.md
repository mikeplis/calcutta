# 07: Sell lots from the first to the last

**What to build:** Players bid and pass on their own devices and the auction runs from the first lot to the last by the group's rules. The auction page in this ticket is plain: the current lot's name, the high bid and its holder, whose turn it is, and bid and pass controls for the player whose turn it is. Ticket 08 fills in the rest of the page. The rules are in section D of the inventory as marked there. Covers spec stories 39 to 57.

**Blocked by:** 05, 06

**Status:** resolved

- [x] The first player in the rotation has first right to open the first lot. After that the winner of the previous lot does.
- [x] During opening, a player bids $1 or more, or passes. A pass moves the right to open to the next player in the rotation with at least $1, and does not put the passer out.
- [x] Opening keeps going round the rotation until someone bids.
- [x] Once a lot has a bid, turns follow the rotation starting after the high bidder.
- [x] A bid is a whole-dollar amount from the high bid plus $1 up to the bidder's balance. Any other amount is refused with a reason.
- [x] A pass after the first bid puts that player out for the rest of the lot.
- [x] A player who cannot afford the next minimum bid is skipped as if they had passed.
- [x] The lot goes to the high bidder as soon as nobody else can or will bid, including straight after an opening bid nobody can beat.
- [x] The winner's balance drops by the price and the lot becomes theirs.
- [x] If the previous winner has no money, the right to open moves on round the rotation to the next player who has some.
- [x] The auction is complete when the last lot sells.
- [x] An action out of turn, by an unknown player, or after completion is refused and changes nothing.
- [x] If two devices submit at the same moment, the second is checked against the list that includes the first.
- [x] Bid and pass controls show only on a device whose player has the turn.
- [x] There is no clock.
- [x] Rules tests are written as action lists and cover every criterion above, plus a whole auction played to completion.
- [x] An emulator test covers two devices bidding in turn and one device submitting out of turn.
