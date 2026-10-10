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

## Tournament results

Results come from the public NCAA bracket feed. A browser cannot call the feed, so the `bracketFeed` Cloud Function in `functions/` relays it, and Hosting sends `/api/bracket-feed/<year>` to that function. Under `npm run dev` the same path goes straight to the feed through Vite's proxy.

The app stores a year's results in the Firestore document `results/<year>`, and every auction of that year shares them. A stored copy younger than ten minutes is reused. If a fetch fails, the app shows the stored copy with its age.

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

A correction with an unknown team ID or game number is ignored. The results then carry an error that says which correction is wrong.

## Deploying

```sh
npm run deploy
```

This builds the app and publishes it to Firebase Hosting (site `calcutta-bid` in project `calcutta2-ecac7`), replacing what is live. It also deploys the `bracketFeed` function. It needs `npx firebase login` once.

To deploy only one of the two, run `npx firebase deploy --only functions` or `npm run build && npx firebase deploy --only hosting`. Deploy the function before or with Hosting, because Hosting's rewrite names it.

## Stack

React, TypeScript, Vite and Tailwind, with Firestore and Firebase Hosting. Tests run on Vitest.
