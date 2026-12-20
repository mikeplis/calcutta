# Calcutta

An app for running a March Madness Calcutta. A group of people bid play money for ownership of tournament teams in a live auction, each from their own phone or computer, then follow a leaderboard as the tournament plays out.

This branch is V2, a rebuild. An admin creates an auction and shares its link, players join the lobby and bid from their own devices, and once the last lot sells the same link shows the leaderboard from the tournament's results. What is left before the 2027 tournament is a dry run with real people. The spec is `.scratch/calcutta-v2/spec.md` and the vocabulary is in `GLOSSARY.md`. V1 is kept under the `v1` git tag.

## Requirements

- Node 24
- Java 21, for the Firestore emulator that the emulator tests use

## Running it

```sh
npm install
npm run dev
```

`npm run dev` serves the app at the address Vite prints. It reads and writes the real Firebase project. To try the app without touching the real project, run `npm run dev:emulator` instead. It starts a local Firestore emulator at `127.0.0.1:8080`, runs the app against it, and stops the emulator when you stop the app. Its auctions are gone when it stops.

## Checks

| Command | What it does |
| --- | --- |
| `npx tsc -b` | Type check |
| `npx vitest run` | Pure tests, with no Firebase |
| `npm run test:emulator` | Tests that run several simulated devices against a local Firestore emulator |
| `npm test` | Both sets of tests |
| `npm run lint` | ESLint |

`npm run test:emulator` starts its own emulator on free ports and stops it afterwards, so it can run in several worktrees at once. The first run downloads the emulator.

## Browser rehearsal

With Node 24 and Java 21 installed, run `npm ci` and `npx playwright install chromium webkit` once. Then run:

```sh
npm run test:browser
```

The command starts a fresh Firestore emulator, builds a temporary copy of the app with only the 2026 bracket, and serves it on loopback. It uses the saved 2026 results for normal reads and Refresh. The browser blocks external requests, including team logos. The runner closes the server and emulator and removes the temporary build after the tests.

Chromium sells all 52 lots through the controls, undoes the last sale, and sells it again. The admin, two players, and a spectator each have their own browser storage. The test checks every sale, balances, ranking, and champion owner on all four screens. Allow a few minutes for the sale announcements.

- `npm run test:browser -- smoke.spec.ts` checks joining, reloading, and the first sale in Chromium and WebKit.
- `npm run test:browser -- bids.spec.ts` measures 30 bids after one warm-up. It times a click on one page to the matching high bid in the other page's visible layout. The local 95th percentile must be at most one second. This excludes screen paint and real network conditions.
- `npm run test:browser -- --project=chromium auction.spec.ts` runs just the full auction.

Run `npm run rehearse` separately to test five 14-player auctions at once. It checks late bids, a disconnected player, a suspended tab, two admins undoing the same bid and recovery after a sale. See the [auction runbook](docs/auction-runbook.md) for the limits, in-person rehearsal and rollback steps.

Playwright prints the path to a local trace on failure. Open it with `npx playwright show-trace <path>`. Keep traces private because they can include emulator admin links. The phone check and full rehearsal with people are still required.

## Filling an auction

To check the results page and the leaderboard without bidding by hand, one command makes a complete auction: players added by the admin, every lot of the year's bracket sold, at prices and to owners that vary. It prints the auction link and the admin link.

```sh
npm run fill-auction -- <players> <year> --emulator 127.0.0.1:8080
```

For example, `npm run fill-auction -- 8 2026 --emulator 127.0.0.1:8080` makes an auction of 8 players for the 2026 tournament. The year needs a bracket in `src/bracket/years`.

The command must be told where to write, and its first line of output says where it is writing:

| Option | Where the auction goes |
| --- | --- |
| `--emulator <host:port>` | A local Firestore emulator. Without the option, the address is read from `FIRESTORE_EMULATOR_HOST` or `VITE_FIRESTORE_EMULATOR_HOST`. |
| `--real-project` | The real Firebase project, `calcutta2-ecac7`. The auction stays there, and anyone with its link can open it on the live site. |

With neither option and neither variable set, it stops without writing. To see an emulator's auction, the app must be running against the same emulator, so start `npm run dev:emulator` first and fill the auction from a second terminal.

Two more options:

- `--origin <url>` sets the address the links begin with. The default is `http://localhost:5173` for the emulator and `https://calcutta-bid.web.app` for the real project.
- `--seed <number>` gives a different auction. The same seed, players and year always give the same prices and owners. The default is 1.

The auction is built by submitting ordinary actions through the auction connection, so it is a legal auction by the rules. Filling 14 players takes about 900 actions. Nothing in the app does this, and V1's test mode and Simulate button are gone.

## Tournament results

Results come from the public NCAA bracket feed. A browser cannot call the feed, so the `bracketFeed` Cloud Function in `functions/` relays it, and Hosting sends `/api/bracket-feed/<year>` to that function. Under `npm run dev` the same path goes straight to the feed through Vite's proxy.

The app stores a year's results in the Firestore document `results/<year>`, and every auction of that year shares them. A stored copy younger than ten minutes is reused. If a fetch fails, the app shows the stored copy with its age. The Refresh button always fetches from the feed: it asks the relay at an address Hosting's cache has not seen, where an ordinary fetch may be answered from that cache for up to 30 seconds.

The feed has two sources, and `functions/relay.js` tries them in order: a community proxy, then NCAA's own server. Neither is documented and either can stop working. If both do, change `SOURCES` in that file.

To try the function on your machine without deploying it:

```sh
npm --prefix functions install
npx firebase emulators:start --only functions --project demo-calcutta
curl http://127.0.0.1:5001/demo-calcutta/us-central1/bracketFeed/2026
```

### Correcting a game by hand

If the feed has a game wrong, or is down, store the right result yourself. A fetch never changes or removes it.

1. Open the Firebase console for project `calcutta2-ecac7`, go to Firestore, and open the document `results/<year>`, for example `results/2026`. Create it if it does not exist.
2. Add a field named `corrections` of type map, if there is none.
3. Inside `corrections`, add a map named after the game's number. Give it two string fields, `winner` and `loser`, each holding a team ID.

```
results/2026
  corrections
    203
      winner: "uni"
      loser: "st-johns-ny"
```

Team IDs are the `id` values in `src/bracket/years/<year>.json`. The game number is the feed's `bracketPositionId`:

| Games | Round |
| --- | --- |
| 101 to 104 | Play-in games. The loser is eliminated and the winner earns nothing. |
| 201 to 232 | Round 1, the round of 64 |
| 301 to 316 | Round 2 |
| 401 to 408 | Round 3 |
| 501 to 504 | Round 4 |
| 601 and 602 | Round 5 |
| 701 | Round 6, the championship game |

To find a game's number, open `/api/bracket-feed/<year>` on the live site and search for one of its teams.

The correction shows the next time a device loads results, with no wait for a fetch. It replaces what the feed says about that one game and nothing else. If the wrong team advanced in the feed, correct the later games too. Delete the game's entry from `corrections` to go back to the feed.

A correction with an unknown team ID or game number is ignored. The results page then says so in a line under the age of the results, naming the correction that is wrong, and the browser console logs it. A team in the feed that matches no team ID in the bracket is reported the same way.

## Deploying

```sh
npm run deploy
```

This builds the app and publishes it to Firebase Hosting (site `calcutta-bid` in project `calcutta2-ecac7`), replacing what is live. It also deploys the `bracketFeed` function. It needs `npx firebase login` once.

To deploy only one of the two, run `npx firebase deploy --only functions` or `npm run build && npx firebase deploy --only hosting`. Deploy the function before or with Hosting, because Hosting's rewrite names it.

## Stack

React, TypeScript, Vite and Tailwind, with Firestore and Firebase Hosting. Tests run on Vitest.
