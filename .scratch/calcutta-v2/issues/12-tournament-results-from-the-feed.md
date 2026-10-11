# 12: Tournament results from the feed

**What to build:** The app knows which teams have won which rounds, without anyone entering results. This ticket has no screen. Its proof is the reader tests and a real fetch through the relay. Covers spec stories 104, 107, 109 to 111.

**Blocked by:** 05

**Status:** resolved

- [x] A Cloud Function relays the public NCAA bracket feed for a given year, because browsers cannot call the feed directly.
- [x] A reader with no dependencies turns the feed's response into results keyed by the bracket's team IDs. For each team it gives the rounds won, numbered 1 for the round of 64 to 6 for the championship game, and whether the team is eliminated.
- [x] Play-in games are not a round. The loser of a play-in game is eliminated. The winner carries no win from it.
- [x] A team that has not played is not eliminated.
- [x] A team in the feed that matches no bracket team ID is reported as an error and is not dropped silently.
- [x] Results are stored once per tournament year and shared by all auctions of that year.
- [x] A stored copy younger than ten minutes is reused. A forced fetch always calls the feed.
- [x] If a fetch fails, the stored copy is returned with its age.
- [x] A developer can store a correction for a game by hand. The README says how. A later fetch does not replace it.
- [x] Reader tests use saved copies of the real feed: before any game, during the play-in games, mid-tournament, and complete.
- [x] An emulator test covers reuse within ten minutes, a forced fetch, a failed fetch, and a correction surviving a fetch.

## Comments

- 2026-10-10: Resolved on `v2`. The relay was proven in the local Functions and Hosting emulators only. The deployed function, the production rewrite and production Firestore rules for `results/<year>` are unproven until a deploy.
