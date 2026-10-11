# 09: Undo

**What to build:** The admin reverses the most recent bid or pass, as many times as needed, from any admin device. Covers spec stories 74 to 79.

**Blocked by:** 07

**Status:** resolved

- [x] Undo is an action in the list, per ADR 0001. It cancels the most recent bid or pass that has not already been undone.
- [x] Repeated undo steps back one bid or pass at a time.
- [x] Undoing the action that sold a lot brings the lot back up with the winner's balance restored and the earlier turn reinstated.
- [x] Undo is refused when there is no bid or pass left to undo. It cannot go back past Start. There is no redo.
- [x] Only an admin device shows the Undo control.
- [x] Undo works after the admin reloads, and from a second device that opened the admin link.
- [x] Every device shows a notice that the admin undid an action, naming the action.
- [x] No device loses which player it is when an undo happens.
- [x] Rules tests cover undo during opening, mid-lot, across a sale, across the completing sale, repeated undo, and undo with nothing to undo.
- [x] An emulator test covers undo from a second admin device reaching all devices with identities intact.
