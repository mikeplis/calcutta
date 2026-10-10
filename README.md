# Calcutta

An app for running a March Madness Calcutta. A group of people bid play money for ownership of tournament teams in a live auction, each from their own phone or computer, then follow a leaderboard as the tournament plays out.

This branch is V2, a rebuild in progress. So far an admin can create an auction and players can join its lobby. The plan is in `.scratch/calcutta-v2/spec.md` and the vocabulary is in `GLOSSARY.md`. V1 is kept under the `v1` git tag.

## Requirements

- Node 24
- Java 21, for the Firestore emulator that the emulator tests use

## Running it

```sh
npm install
npm run dev
```

`npm run dev` serves the app at the address Vite prints. It reads and writes the real Firebase project. To use a local Firestore emulator instead, start one and set `VITE_FIRESTORE_EMULATOR_HOST=127.0.0.1:<port>` before `npm run dev`.

## Checks

| Command | What it does |
| --- | --- |
| `npx tsc -b` | Type check |
| `npx vitest run` | Pure tests, with no Firebase |
| `npm run test:emulator` | Tests that run several simulated devices against a local Firestore emulator |
| `npm test` | Both sets of tests |
| `npm run lint` | ESLint |

`npm run test:emulator` starts its own emulator on free ports and stops it afterwards, so it can run in several worktrees at once. The first run downloads the emulator.

## Deploying

```sh
npm run deploy
```

This builds the app and publishes it to Firebase Hosting (site `calcutta-bid` in project `calcutta2-ecac7`), replacing what is live. It needs `npx firebase login` once.

## Stack

React, TypeScript, Vite and Tailwind, with Firestore and Firebase Hosting. Tests run on Vitest.
