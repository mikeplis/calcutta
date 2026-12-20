# Calcutta auction rehearsal and recovery

## Run the local rehearsal

Use Node 24, Java 21 and a clean checkout. Record the commit with `git rev-parse HEAD`. Install dependencies with `npm ci` and browser binaries with `npx playwright install chromium webkit`.

```sh
npm run lint
npm run build
npm test
npm run test:browser
npm run rehearse
```

The last two commands start separate local emulators and temporary builds with the 2026 bracket. The first browser suite covers the full auction, sale Undo, resale, standings, storage failure and WebKit smoke test. The longer load scenario runs separately. Do not substitute `npm run dev`. It writes to live Firestore.

The load test starts five 14-player auctions from saved action lists late in bidding. The admin takes turns for players while a second browser displays the bids. The other four auctions advance in parallel. One player tries to bid offline, then takes a real turn after reconnecting. The rehearsal pauses a second admin’s JavaScript while a bid is in flight, then checks that the stale bid cannot transfer. Two admins race to undo one turn. The test repeats the final pass and sale Undo to measure a returning player’s view across 31 sales of the same lot. The final sale stands.

Require 30 measured samples after one warm-up for each path. Reconnect timing includes the two-second sale display. The 95th percentile must stay within 2 seconds from click to the other page’s visible bid and 10 seconds from restoring connectivity to the current lot and bid. These measurements include emulator and browser work on one machine. They do not predict venue Wi-Fi performance.

Check the printed document sizes and action counts. Replay must show one owner per sale, no negative balances, and each player’s balance plus spending equal to their starting balance. If everyone runs out of money, remaining lots can be unsold. A second Undo for one mistake, a wrong owner, incorrect points, an unrecoverable identity or a stuck turn blocks release.

On failure, keep the console output and the trace under `test-results/`. Open it locally with `npx playwright show-trace <path>`. The rehearsal attaches the five action lists as `auction-logs` on test failure after setup. Keep private links out of reports. Save the shortest action list that still reproduces the failure, the last agreed lot and bid, the device roles, browser versions and network steps. Rerun the failing case and both browser commands after fixing it.

## Rehearse with people

Before inviting anyone, the owner records the deployed commit, Hosting release ID, and a known working release compatible with the same bracket and stored auctions. Keep the admin link private and available on a second device. Give everyone else the auction link. Use a dedicated rehearsal auction.

1. Check joining by text link, private browsing, a five-minute phone lock during lobby changes and a second admin on iPhone Safari and Android Chrome. Verify the numeric keyboard, bid amount, player name, both buttons and the audible alert after a tap.
2. Have four or more people play all 52 lots. Add another player by name and have the admin act for them. Close and reopen a tab, switch devices, reload the admin page, undo one bid and undo a separate sale.
3. Confirm the last sale and standings on every device. Independently total the 2026 winners against the sale list. Check ties and champion ownership. Record the revision, device, OS, browser and result for each step. Repeat failures after fixes.

## Recover during bidding

1. Ask everyone to stop bidding. There is no pause button. Have one admin coordinate recovery.
2. Compare the current lot, high bid, next player and last history line on two connected devices. If a bid appears, do not submit it again. Wait for an in-flight attempt to settle before acting for someone else.
3. Restore connectivity and reopen the same auction link. Check the displayed identity. Choose the correct name again if needed. A full browser store can keep a choice only until reload, and an older saved identity may return. Use the private link to restore admin access.
4. If the latest turn was wrong, read the Undo label aloud. One admin taps it once. Check whether it also reversed a sale. Confirm the owner, balances and next turn on both devices before resuming. If the mistake is older, stop and reconcile the history before undoing anything.
5. If the feed fails, keep the saved standings and note their age. Retry Refresh when the feed recovers. A feed outage alone does not require another auction or a rollback.

## Roll back a broken release

Only the owner rolls back production. If a fresh page on another connected device still shows a release regression, keep bidding stopped. Preserve the auction link, last agreed history and both release IDs.

In Firebase Hosting for project `calcutta2-ecac7`, site `calcutta-bid`, select the previously verified compatible release in release history and roll back to it. Confirm the active release ID. A Hosting rollback leaves Firestore data, rules and the feed function in place. If those changed incompatibly or no compatible build is known, stay paused and have the owner resolve the mismatch. Never replace the live action list with a rehearsal log.

Reload every client. Reopen the original auction on the admin and a player device. Compare the last agreed sale, balance, current lot, high bid and next player. Resume only when both devices agree. Record the incident and the first confirmed turn after recovery.
