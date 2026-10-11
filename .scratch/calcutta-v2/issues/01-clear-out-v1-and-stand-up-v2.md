# 01: Clear out V1 and stand up the V2 project

**What to build:** The `v2` branch holds no V1 application code, and an empty V2 app builds, deploys and has a working test setup for both seams in the spec. V1 stays reachable through the `v1` tag only. Do not read or copy V1 source for structure, naming or tests.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The V1 source, V1 tests, the V1 bracket file, the V1 bracket script, the V1 Cloud Function and `prompt.md` are removed from the `v2` branch.
- [x] `GLOSSARY.md`, `docs/` and `.scratch/` are untouched.
- [x] A new React, TypeScript, Vite and Tailwind app shows a placeholder page, with no client state library.
- [ ] The app deploys to the existing Firebase hosting site configuration.
- [x] The type check and the test command both pass.
- [x] One placeholder test runs a pure function with no Firebase.
- [x] One placeholder test starts two simulated devices against the local Firestore emulator, has one write a value, and checks the other receives it.
- [x] The Stack, Architecture and build sections of `CLAUDE.md` describe V2 and how to run the emulator tests. The `## Agent skills` section is unchanged.
- [x] The README says what the app is and how to run it, replacing the Vite template text.

## Comments

- 2026-10-10: Resolved on `v2`. The deploy criterion is left unticked: the hosting config is in place and `npm run build` passes, but no deploy was run.
