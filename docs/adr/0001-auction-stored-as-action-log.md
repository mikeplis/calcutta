# An auction is stored as its list of actions

An auction is stored as the ordered list of everything that happened in it (players joined, auction started, bids, passes, undos), and the current state is always computed from that list. We chose this over storing the current state and overwriting it (what V1 did) because V1's undo history lived only in the admin's browser and was lost on reload, and because the bugs that hurt in March 2026 were hard to reproduce after the fact.

## Considered Options

- **Store current state plus a persisted undo stack.** Simpler to read at a glance, but undo needs its own storage and its own consistency rules, and a bug report is a state with no record of how it was reached.

## Consequences

- Undo is "disregard the most recent bid or pass". It survives reloads and works from any admin device.
- The bidding rules are tested as "given this list of actions, expect this state", and any real auction can be replayed as a test.
- An auction is a few thousand small entries at most, so the whole list lives in one document. If that ever stops being true this decision needs revisiting.
