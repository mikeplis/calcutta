# Calcutta Project Instructions

This branch is V2, a rebuild. V1 is reachable through the `v1` git tag only and is not a reference for structure, naming or tests. The spec is `.scratch/calcutta-v2/spec.md`.

## Build and test
- `npx tsc -b` — TypeScript type checking (strict mode)
- `npx vitest run` — the pure tests (seam 1). No Firebase, no browser, fast.
- `npm run test:emulator` — the emulator tests (seam 2). Starts a local Firestore emulator, runs the `*.emulator.test.ts` files against it, and stops it. Needs Java.
- `npm test` — the pure tests, then the emulator tests
- `npm run build` — type check and production build into `dist/`
- `npm run deploy` — build and deploy to Firebase Hosting. This replaces the live site. Only the user runs it.

### Emulator tests
- A test file named `*.emulator.test.ts` runs only under `npm run test:emulator`. Any other `*.test.ts` is a pure test and must not import Firebase.
- Get a simulated device from `startDevice()` in `src/testing/devices.ts`, and call `shutDownDevices` in `afterEach`. Each device has its own Firestore connection.
- Parallel runs from different worktrees are safe. `scripts/emulator-test.ts` picks free ports for the emulator at start-up and keeps its config and logs in a temporary directory. Do not add an `emulators` block with fixed ports to `firebase.json`.
- Set `FIRESTORE_EMULATOR_PORT` to pin the Firestore port for one run. Tests read the address from `FIRESTORE_EMULATOR_HOST`, which the command sets.
- Arguments after `--` go to vitest: `npm run test:emulator -- src/connection`.
- The test files in one run share one emulator database, so give each test its own document path.
- The emulator runs as the `demo-calcutta` project and cannot reach the real Firebase project.

## After every code change
- Consider whether new or updated tests are warranted. If so, add them before moving on.
- Run `npx tsc -b`, `npx vitest run` and `npm run test:emulator` before considering work complete.

## Stack
- React 19, TypeScript, Tailwind CSS v4, Vite
- No client state library, and no router yet
- Firebase: Firestore for auctions and results, Hosting for the app (site `calcutta-bid`)
- Vitest for tests, with `firebase-tools` supplying the Firestore emulator
- Screens have no component tests, so there is no jsdom or React Testing Library

## Architecture
So far `src/` holds a placeholder page (`App.tsx`, `placeholder.ts`) and the emulator test helper (`src/testing/`). The spec names the modules that tickets will add:

- The auction rules module — pure. Takes a list of actions and the year's lots, returns the auction as it stands, and says whether an action is legal.
- The auction connection module — the only thing screens use to reach an auction. Owns the device's memory and all Firestore reads and writes.
- The leaderboard module and the results reader — pure.
- Bracket data — one bracket per tournament year, shipped with the app.
- Screens — thin. They draw what the connection module gives them and send actions back, and hold no auction state.

Pure modules are tested at seam 1 and the connection module at seam 2. When a ticket adds a module, record its directory here.

## Agent skills

### Issue tracker

Specs and tickets live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`), recorded as a `Status:` line in each ticket file. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` at the repo root and decisions in `docs/adr/`. See `docs/agents/domain.md`.
