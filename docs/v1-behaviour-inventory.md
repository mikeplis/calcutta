# V1 behaviour inventory

What V1 does today, written as behaviour only. No V1 types, file names or structure appear here on purpose: this document, the glossary and the V2 spec are the only things V2 work should draw on.

Sources: the V1 code at commit `40b6545`, the original `prompt.md`, and the 77-commit history (Feb 28 – Mar 22, 2026).

**Verdicts** were filled in from the grilling session of 2026-10-06: `keep`, `change` (with the new behaviour) or `drop`. Rows marked ⚠️ are places where V1 was inconsistent, half-removed or fragile. The terms used are defined in `GLOSSARY.md`; the two structural decisions are in `docs/adr/`.

## A. Creating an auction

| ID | Behaviour | Verdict |
|----|-----------|---------|
| A1 | Anyone who opens the site lands on a setup page and can create an auction. No sign-in. | keep |
| A2 | The auction can be given an optional name (e.g. "March Madness 2026"). | keep |
| A3 | The creator types in the list of players by name. Duplicate names get a number suffix ("Mike 2"). | change: players type their own name when they join in the lobby. The admin can also add a player by name for someone with no device. |
| A4 | Players can be reordered with up/down arrows. This order is the bidding rotation. | change: rotation is join order. No reordering. |
| A5 | One starting balance applies to every player (setup default is $100; whole dollars only). | keep (default $100) |
| A6 | The first player in the list opens the first lot. There is no separate "pick the first opener" control (it was removed). | keep |
| A7 | The lots come pre-filled from a file shipped with the app containing the current year's bracket. | keep |
| A8 ⚠️ | The lot list is read-only in the setup page. The only ways to change it are importing a JSON file or "Reset to Default". The original brief asked for reorder, rename, bundle and unbundle; none of that was built. | keep: read-only, no lot editor |
| A9 | Setup (players + lots) can be exported to a JSON file and imported again, with validation and an error message on a bad file. | drop |
| A10 | "Start Auction" needs at least 2 players and 1 lot. | keep |
| A11 | Starting the auction creates a shareable URL containing the auction's ID. The creator gets a "Share" button that copies it. | keep, plus a second private admin link for the creator |
| A12 ⚠️ | Creating and starting are one step: there is no lobby. Players cannot be added, removed or renamed once the auction exists. | change: a lobby comes before Start. Nobody joins after Start. |
| A13 | "Test mode" checkbox: lets one person run a whole auction alone by acting for every player from one device, shows a TEST MODE badge, and waives the 2-player minimum hint. | drop: replaced by admin-added players plus acting as |
| A14 | In test mode the admin gets a "Simulate" button that instantly sells every remaining lot to random players for $1–3, to get to the results page quickly. | drop: a developer script fills an auction instead |

## B. Lots and the bracket

| ID | Behaviour | Verdict |
|----|-----------|---------|
| B1 | A lot is one team or a bundle of teams sold together. | keep |
| B2 | Default bundling per region: seeds 14/15/16 together, seeds 12/13 together, seeds 1–11 individually. That is 13 lots per region, 52 total. (The original brief had 15/16 and 13/14 bundles with 1–12 individual, 56 lots; it was changed on Mar 15.) | keep |
| B3 | Lot order: region by region; within a region the 14/15/16 bundle first, then 12/13, then seeds 11 down to 1. So the best teams in each region sell last. | keep |
| B4 | Play-in (First Four) pairs are sold as a single slot: both teams sit in the same lot, labelled "Texas or NC State". Whoever wins the play-in is the team the owner ends up with. | keep |
| B5 | Each team carries: name, seed, region, logo, win–loss record, conference. | keep |
| B6 | Each team also carries a KenPom rank and efficiency margin, and the lot card shows historical odds of a seed reaching each round. *(You've said: not needed for V2, maybe later.)* | drop (maybe later) |
| B7 ⚠️ | The bracket file is produced by a script the developer runs by hand each year after Selection Sunday, followed by a redeploy. KenPom data comes from a manually saved web page. | keep: one bracket per year, maintained by the developer. Each team gets a stable ID. |

## C. Joining and identity

| ID | Behaviour | Verdict |
|----|-----------|---------|
| C1 | Opening an auction URL shows a "who are you?" list of the player names. You tap your name to claim it. | change: you join by typing your name. "Which one are you?" appears only on a device with no memory of the auction after Start. |
| C2 | A name someone else has claimed is greyed out and cannot be taken. | drop: no claims, no locks (ADR 0002) |
| C3 | Your device remembers which player you are for that auction, so closing the tab and coming back puts you straight back in. | keep |
| C4 ⚠️ | There is no way to release or reassign a claim. If someone taps the wrong name, switches from phone to laptop, or clears their browser data, their player is stuck as "taken" and nobody can bid for them. | change: solved by having no locks; tap your name again on any device |
| C5 ⚠️ | The creator is the admin, but only in the browser tab that created the auction; admin status is remembered more weakly than player identity. Coming back via the "Recent Auctions" page restores it. Nothing stops anyone else from acting as admin if they know how. | change: opening the private admin link makes a device the admin |
| C6 | The admin is also a player: they claim a name like everyone else. | change: the admin joins like anyone else and may choose not to play |
| C7 | There is no spectator mode while the auction is running; you must claim a player to see it. Once the auction is complete, anyone with the URL can view results without claiming. | change: anyone with the link can watch as a spectator at any stage |
| C8 | A "Recent Auctions" page lists up to 20 auctions this device has visited, with name, date and whether you were admin or participant. | keep |
| C9 ⚠️ | Nothing verifies who sends a bid. Any device could submit an action on behalf of any player, and anyone with the URL can read or overwrite the whole auction. *(You've said: this doesn't need to be very secure.)* | keep: accepted (ADR 0002) |

## D. Bidding rules

| ID | Behaviour | Verdict |
|----|-----------|---------|
| D1 | Lots are sold one at a time in the fixed order. | keep |
| D2 | The winner of the previous lot opens the next one. | keep |
| D3 ⚠️ | The opener may **pass** instead of opening; the right to open then moves to the next player in rotation who has at least $1. The original brief said the opener *must* bid and cannot pass. | keep: the opener may pass. A pass during opening only moves the turn on. |
| D4 ⚠️ | If every player passes on opening, the turn just keeps going round. The lot is never automatically skipped; the admin has to skip it. | keep: it goes round until someone bids. No skipping. |
| D5 | Minimum opening bid is $1. Bids are whole dollars. | keep |
| D6 | After the opening bid, turns go round the rotation starting after the high bidder. On your turn you raise by at least $1, or pass. | keep |
| D7 | You can bid any amount up to your full balance (jump bids are allowed). | keep |
| D8 | Passing puts you out for the rest of that lot only. | keep |
| D9 | A player whose balance is below the next minimum bid is skipped automatically, as if they had passed. | keep |
| D10 | When only the high bidder is left, they win. The price comes off their balance and the next lot begins immediately. | keep |
| D11 | If the opening bid is one nobody else can beat, the lot sells on the spot. | keep |
| D12 | If the previous winner has $0, the right to open moves to the next player in rotation with money. | keep |
| D13 | There is no clock. A player can take as long as they like on their turn, and there is no "going once, going twice". | keep: no clock. The admin acts as a stalled player. |
| D14 | Money is play money: nothing in the app relates balances to real stakes or payouts. | keep |
| D15 | When the last lot is sold or skipped the auction is complete and everyone moves to the results page. | change: complete when the last lot is sold (no skipped lots) |

## E. The auction page

| ID | Behaviour | Verdict |
|----|-----------|---------|
| E1 | Everyone sees the same live state: the current lot with its teams (logo, seed, region, record, conference), the high bid and who holds it. | keep |
| E2 | While waiting for an opening bid it says "Waiting for *name* to open". | keep |
| E3 | Bid controls appear only on your own device and only when it is your turn. | keep |
| E4 | Bid box pre-filled with the minimum bid; an Open/Raise button; a Pass button; a line showing your minimum and balance. | keep |
| E5 | Quick buttons: +$1, +$5, +$10, +$25 on a raise; exact $1/$5/$10/$25 on an opening bid. Capped at your balance. | keep |
| E6 | Keyboard: Enter bids, Escape passes. | drop |
| E7 | Your device plays a "ding" when it becomes your turn. | keep |
| E8 | A "SOLD" state shows winner and price on the lot card for about two seconds (or until dismissed) before the next lot appears. | keep |
| E9 | Player list: every player's balance, who has passed on this lot, whose turn it is, and balances shown in red when under 20% of the starting amount. | keep, without the red low-balance colour |
| E10 | Each player row expands to show the lots they've won and what they paid. | keep |
| E11 | Lot history: completed lots, most recent first, with winner and price; skipped lots shown as "Skipped". | keep (no skipped lots) |
| E12 | Works on a phone: two-row header, player list placed above lot history. | keep: phone is a first-class target |
| E13 | Buttons show a pressed animation and loading state so a tap visibly registers. | keep |

## F. Admin powers during the auction

| ID | Behaviour | Verdict |
|----|-----------|---------|
| F1 | Undo the last bid or pass, repeatedly, up to 50 steps back. This can reverse a completed sale. | keep |
| F2 ⚠️ | Undo only works from the admin's current browser session. If the admin reloads the page, the undo history is gone. | change: undo survives reloads and works from any admin device (ADR 0001) |
| F3 | Skip Lot (with a confirmation): marks the current lot unsold and moves on. Only available before the opening bid. | drop |
| F4 ⚠️ | A skipped lot stays unsold for good: nobody owns those teams and there is no way to bring it back. | drop: every lot ends up owned |
| F5 ⚠️ | Pause/Resume exists in the rules but the button was removed after a bug and never restored. | drop |
| F6 ⚠️ | "Award this lot to a player at a price" exists in the rules but only the test-mode Simulate button uses it; the admin cannot use it to fix a mistake. | drop |
| F7 | "New Auction" (with confirmation) takes the admin back to setup. The old auction still exists at its URL. | keep |
| F8 ⚠️ | The admin cannot bid or pass on behalf of an absent or disconnected player (except in test mode, where everyone can act for anyone). | change: the admin can bid or pass as any player. No mode: on that player's turn the admin sees distinct controls labelled with the player's name, and the history records that the admin entered it. |
| F9 ⚠️ | The admin cannot edit a balance, change who owns a lot after the fact, or reorder upcoming lots. | drop: undo plus acting as covers it |

## G. Results and leaderboard

| ID | Behaviour | Verdict |
|----|-----------|---------|
| G1 | The same auction URL becomes the results page once the auction is complete and stays that way for the whole tournament. | keep |
| G2 | Scoring: each win is worth **the team's seed × the round number** (round of 64 = 1 … championship game = 6). A 12-seed winning its first game earns 12; a 1-seed winning the title game earns 6. A player's score is the sum over all their teams. | keep |
| G3 | Play-in games earn nothing. The play-in loser is marked eliminated; the winner carries on in the lot. | keep |
| G4 | Money left unspent at the end of the auction counts for nothing. | keep |
| G5 | Points leaderboard: players ranked by points. Expanding a player lists each of their teams with its points; hovering shows who it beat in each round. | keep, without the hover text. Ties are shown as ties. |
| G6 | Team colouring: green = alive and has won, grey = hasn't played yet, struck through = eliminated. | keep |
| G7 ⚠️ | A "Tournament Winner" section lists every owned team still alive, with its owner, and names the owner of the champion once there is one. It is unclear from V1 whether owning the champion is a separate prize or just a display. | change: the champion owner is a second prize, shown separately from the leaderboard |
| G8 | Game results are pulled automatically from a public NCAA data feed. They are shared across all auctions, refreshed at most every 10 minutes, re-checked by an open page every 5 minutes, and a Refresh button forces an update. The page shows "Updated *n*m ago". | keep |
| G9 ⚠️ | If the feed is down or changes format, the leaderboard shows stale data or nothing. There is no way to enter or correct a result by hand. Teams are matched to results by name and seed, so a spelling difference between the bracket file and the feed silently scores a team as zero. | change: teams are matched to results by stable ID, not name. The developer can correct a result by hand, outside the app. |
| G10 ⚠️ | The tournament year is taken from today's date, so an auction's results page stops making sense the following January. | change: an auction is tied to its tournament year for good |
| G11 | Auction results table: every lot with its teams, winner and price; skipped lots listed. | keep (no skipped lots) |
| G12 | Player summary table: total spent, number of lots, remaining balance. | keep |
| G13 | Export CSV of the auction results and player summary. | drop |
| G14 | The live auction page has no points view; the auction's own results page has no "what did each team cost per point" view. | keep |

## H. Reliability, as learned in March 2026

Not features, but things the history shows went wrong and had to be patched live. V2 should treat each as a requirement.

| ID | What happened | Verdict |
|----|---------------|---------|
| H1 | A player who closed the tab could not get back in as themselves. It took three fixes over one day. | requirement: met by ADR 0002 |
| H2 | The admin lost admin status on reload, and again when returning from the Recent page. | requirement: met by the admin link |
| H3 | Undoing an action wiped out everyone's player claims. | requirement: met by ADR 0001 and 0002 |
| H4 | The results feed could not be called from the browser and needed a server-side relay, discovered on the first day of the tournament. | requirement |
| H5 | Teams that had not played yet were shown as eliminated; play-in losers were not shown as eliminated. | requirement |
| H6 | The Refresh button returned cached results instead of fresh ones. | requirement |
| H7 | Fractional bids were accepted until whole-dollar bids were enforced. | requirement |
| H8 | A new auction given a name failed to save. | requirement |
| H9 | Automated tests covered the bidding rules well, but nothing tested joining, reconnecting, or two devices at once: exactly the areas that broke. | requirement: rule tests as action lists, multi-device tests against the Firebase emulator, and a scripted full dry run before March |
