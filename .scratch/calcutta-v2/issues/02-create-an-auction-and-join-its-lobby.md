# 02: Create an auction and join its lobby

**What to build:** An admin opens the app, names an auction, sets the starting balance and creates it. They receive an auction link and a private admin link. Players open the auction link, type a name and appear in the lobby on every device without a refresh. This is the first slice through every layer: the action list in Firestore, the auction rules module, the auction connection module and the screens. Covers spec stories 1 to 3, 5 to 7, 9 to 12, 14 to 16, 19 and 20.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] An auction is stored as one document holding its ordered list of actions, per ADR 0001. No computed state is stored.
- [ ] Creating an auction needs no sign-in and records its name, starting balance and tournament year. The default balance is $100.
- [ ] The creator sees the auction link with a copy button, and the admin link with a note to save it and keep it private.
- [ ] The creating device is the admin for that auction.
- [ ] A visitor to the auction link sees a form to join by typing a name.
- [ ] A name already in use in that lobby is refused with a message.
- [ ] The lobby lists the players in the order they joined, which is the rotation, and updates on every device as players join.
- [ ] The admin can join as a player through the same form, and can leave it unused.
- [ ] Two auctions created separately share nothing.
- [ ] Rules tests cover created and joined actions, including the duplicate name refusal.
- [ ] Emulator tests cover one device creating an auction, a second opening the link and joining, and both seeing the same lobby.
- [ ] The screens reach the auction only through the auction connection module.
