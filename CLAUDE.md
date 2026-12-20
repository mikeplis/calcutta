# Calcutta Project Instructions

This branch is V2, a rebuild. V1 is reachable through the `v1` git tag only and is not a reference for structure, naming or tests. The spec is `.scratch/calcutta-v2/spec.md`.

## Build and test
- `npx tsc -b` — TypeScript type checking (strict mode)
- `npx vitest run` — the pure tests (seam 1). No Firebase, no browser, fast.
- `npm run test:emulator` — the emulator tests (seam 2). Starts a local Firestore emulator, runs the `*.emulator.test.ts` files against it, and stops it. Needs Java.
- `npm test` — the pure tests, then the emulator tests
- `npm run build` — type check and production build into `dist/`
- `npm run deploy` — build and deploy to Firebase Hosting, and deploy the `bracketFeed` function and the Firestore rules in `firestore.rules`. This replaces the live site. Only the user runs it.

### Emulator tests
- A test file named `*.emulator.test.ts` runs only under `npm run test:emulator`. Any other `*.test.ts` or `*.test.js` file is a pure test and must not import Firebase.
- Get a simulated device from `startDevice()` in `src/testing/devices.ts`, and call `shutDownDevices` in `afterEach`. Each device has its own Firestore connection.
- Parallel runs from different worktrees are safe. `scripts/emulator-test.ts` picks free ports for the emulator at start-up and keeps its config and logs in a temporary directory. Do not add an `emulators` block with fixed ports to `firebase.json`.
- Set `FIRESTORE_EMULATOR_PORT` to pin the Firestore port for one run. Tests read the address from `FIRESTORE_EMULATOR_HOST`, which the command sets.
- Arguments after `--` go to vitest: `npm run test:emulator -- src/connection`.
- The test files in one run share one emulator database, so give each test its own document path.
- The emulator runs as the `demo-calcutta` project and cannot reach the real Firebase project.
- The emulator runs under `firestore.rules`, the rules `npm run deploy` gives the real project, so a device in a test can do only what the rules allow. They allow no deletes, so a test clears a document with `clearDocument` from `src/testing/clearing.ts`.

## After every code change
- Consider whether new or updated tests are warranted. If so, add them before moving on.
- Run `npx tsc -b`, `npx vitest run` and `npm run test:emulator` before considering work complete.

## Stack
- React 19, TypeScript, Tailwind CSS v4, Vite
- No client state library and no router. `src/screens/navigation.ts` reads the address bar.
- `npm run dev` uses the real Firebase project. `npm run dev:emulator` runs the app against a local Firestore emulator at `127.0.0.1:8080` instead, and `scripts/firestoreEmulator.ts` is what it and `npm run test:emulator` share to start one.
- Firebase: Firestore for auctions and results, Hosting for the app (site `calcutta-bid`)
- Vitest for tests, with `firebase-tools` supplying the Firestore emulator
- Screens have no component tests, so there is no jsdom or React Testing Library

## Architecture
Pure modules are tested at seam 1 and the connection and stored results at seam 2. When a ticket adds a module, record its directory here.

- `src/rules/` — pure.
  - `auction.ts` — the auction rules module. `auctionFrom(actions, lots)` returns the auction as it stands and `judge(actions, action, lots)` says whether one more action is legal, with the reason if not. `lots` is the lot IDs in selling order. Both run the same `step`, so add a new kind of action by adding it to the `Action` type and giving `step` a case for it.
  - `outcome.ts` — `auctionOutcome(auction, lots)`: who owns each lot and what each player spent, for the results page.
- `src/bracket/` — pure. `bracket.ts` gives `bracketFor(year)`, the teams and the lots in selling order, from `years/<year>.json`. `npm run bracket -- <year>` writes that file. Look a lot up by its ID with `lotIn` and `lotNameIn`.
- `src/connection/` — the auction connection module, the only thing screens use to reach an auction. It owns the device's memory and all Firestore reads and writes.
  - `connection.ts` — `connectDevice({ firestore, memory })` gives `createAuction` and `openAuction(auctionId)`. An open auction has `current()`, `subscribe()`, `join(name)`, `bid(amount)`, `pass()` and `submit(action)`. `submit` takes only what the admin does: adding and removing a player, Start and undo. `bid` and `pass` do not say who the turn is for. The connection works that out inside the transaction, along with the `byAdmin` mark, and checks the admin key there against the auction's own. An auction is the document `auctions/<id>`, holding `actions` and `adminKey`. Who the device is never touches the auction: `choosePlayer(playerId)`, `watch()` and `chooseAgain()` write to the device's memory only, `openAuction(auctionId, adminKey)` makes the device the admin when the key is the auction's own, and `recentAuctions()` lists the auctions the device has visited. A reload in an emulator test is `connectDevice` called again on the same device.
  - A subscribed device sends a bid, a pass or an undo for the list it is showing, and the transaction refuses it if the list has grown since. A device that is not subscribed is showing nothing, so it sends one for the list the transaction first reads, and a rerun of the transaction is held to that list too. The player a turn is for comes from that same list, so a turn never moves to the next player. Lobby actions are judged by the rules alone. In an emulator test use `openOn` from `src/testing/watching.ts` when the test is about what a device had seen. `rerun.emulator.test.ts` shows how to force a rerun.
  - `role.ts` — pure. `roleOf(device, auction, adminKey)` gives `Me` from what the device remembers: the flags `player`, `isSpectator`, `isAdmin` and `adminKey`, and the answers `turnTaker`, `isMyTurn` and `mustChooseWhoYouAre`. The connection uses it both to show `me` and to accept or refuse. Answer a new question about what a device may do here, not in a screen.
  - `links.ts` — pure. The auction link is `/a/<id>` and the admin link adds `?admin=<key>`. The recent auctions page is `/recent`. `pageAt` says which page an address shows.
  - `deviceMemory.ts` — what a device remembers, shaped like `localStorage`.
  - `firebaseProject.ts` — pure. The real project's config, the emulator's project ID, and `emulatorAt(address)` for a `host:port`.
  - `thisDevice.ts` — the one `connection` for the real browser and the real Firebase project. Screens import `connection` from it, and `results/thisDevice.ts` shares its `firestore`. Nothing else imports it.
- `src/results/` — tournament results.
  - `results.ts` — pure. The results reader in two halves: `readFeed(feed, bracket)` gives the decided games, and `resultsFrom(bracket, reading, corrections?)` gives `Results`, which is `teams[teamId] = { roundsWon, eliminated, lostPlayIn }` plus `errors`. `teamIn(entry, results)` gives the team a lot entry has come down to, which for a play-in slot is the play-in winner or null. Tested against the saved feeds in `fixtures/`.
  - `relay.ts` — pure apart from `fetch`. `relayPath(year, { freshAt })` is where the app asks for the feed. A forced fetch uses a path Hosting's CDN has never seen.
  - `src/screens/results/yearOnScreen.ts` — keeps one year’s requests together, drops late answers after Refresh or a year change, and keeps the last standings visible on failure.
  - `storedResults.ts` — `storedResults({ firestore }).resultsFor(year, { force })` reuses the copy in `results/<year>` if it is younger than ten minutes and otherwise fetches through the relay. The `kept` counter detects polls overtaken by another result. The `refreshing` map orders overlapping Refresh requests by server time. Each failed request removes only its own marker. It never writes the document's `corrections` field, which a developer fills in by hand. Tested at seam 2. Those tests share the one document `results/2026` and clear it before each test.
  - `thisDevice.ts` — the one `results` store for the real browser. Only screens import it.
- `src/leaderboard/` — pure. `leaderboardFor(auction, bracket, results)` gives the ranked players with ties, each player's teams with points and status, the teams still alive with owners, and the champion owner.
- `src/screens/` — thin. They draw what the connection gives them through `useAuction(auctionId)` and send actions back, and hold no auction state. `AuctionScreen` picks the screen for the auction's stage. `navigation.ts` stands in for a router. In a screen, `auction` is the auction as it stands and `onThisDevice` is the `OpenAuction` that actions go back through.
  - `auction/` — the auction page, `AuctionPage.tsx`, and one file for each part of it.
  - `results/` — the results page's sections: the leaderboard, the teams still alive, the players' spending and the lots.
  - `components/` — what several screens share.
  - Wording and arithmetic that a screen needs live beside it in a `.ts` file with no React, tested at seam 1: `quickBids.ts`, `controlWords.ts`, `historyLines.ts`, `playerStatus.ts`, `problems.ts`, `undoWording.ts`.
- `src/filling/` — `filledAuction` (pure) decides the actions of a complete auction, and `fillAuction` submits them through the connection. `npm run fill-auction` runs it (`scripts/fill-auction.ts`). The app never does.
- `functions/` — the `bracketFeed` Cloud Function, plain JavaScript with its own `package.json`. `relay.js` fetches the NCAA feed and `index.js` serves it at `/api/bracket-feed/<year>`. Never deploy it. Only the user does.
- `src/testing/` — test helpers. For seam 2: simulated devices (`devices.ts`), waiting for a device to see something (`watching.ts`), and auctions that are created or started (`auctions.ts`). For seam 1: a table of named players for rules tests (`table.ts`). `lots.ts` has the 2026 lot IDs for both.

## Agent skills

### Issue tracker

Specs and tickets live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), recorded as a `Status:` line in each ticket file. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` at the repo root and decisions in `docs/adr/`. See `docs/agents/domain.md`.
