# Saved copies of the NCAA bracket feed

Each file is a response in the shape the relay returns (`{"championships": [...]}`), for the 2026 men's tournament. The results reader's tests and the stored-results emulator tests read them through `feeds.ts`.

"Genuine" means every value came from NCAA's servers at the stated time. "Derived" means no response was captured at that moment, so the file was worked out from the complete one.

| File | Moment | Status |
| --- | --- | --- |
| `feed-2026-before-any-game.json` | 16 March 2026 13:46 UTC. The field is set and nothing has been played. | Derived |
| `feed-2026-during-play-in.json` | 18 March 2026 16:46 UTC. Play-in games 101 and 102 are final, 103 and 104 are unplayed. | Derived |
| `feed-2026-mid-round1-live.json` | 19 March 2026 20:48 UTC. The play-in games are final. In the round of 64, 4 games are final, 4 are live and 24 are unplayed. | Genuine, reshaped |
| `feed-2026-mid-round2-live.json` | 22 March 2026 02:08 UTC. The round of 64 is complete. In round 2, 5 games are final, 3 are live and 8 are unplayed. | Genuine, reshaped |
| `feed-2026-complete.json` | All 67 games final. Fetched from `ncaa-api.henrygd.me` on 10 October 2026 UTC. | Genuine, unmodified |

## Genuine, reshaped

The two mid-tournament files are Wayback Machine captures of NCAA.com's own `GetBracketChampionship_ncaa` query. That query wraps the body in `data` and adds a few fields to each game and team. The files here have `data` unwrapped and those fields removed. No value was changed.

## Derived

The two derived files were built from `feed-2026-complete.json`. Every game not final at that moment was set back to unplayed: `gameState` `"P"`, `statusCodeDisplay` `"pre"`, empty `currentPeriod`, `finalMessage` and `contestClock`, `score` `null` and `isWinner` `false` on its teams. A team was kept in a game only if nothing feeds its slot or the game feeding its slot was final.

The rule was checked two ways. Applied to four genuine March captures, it reproduced each one's teams, team order, `isTop`, seeds, scores, winners and bracket positions. Each derived file was also compared to a genuine capture of a different NCAA query (the scoring widget) from the same moment, and agreed on every game's state, teams, seeds, scores and winners.

`title`, `isHome` and `stream` are approximate in the derived files. The reader does not read them.
