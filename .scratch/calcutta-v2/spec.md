# Calcutta V2

Status: ready-for-agent

This spec uses the vocabulary in `GLOSSARY.md`. Two decisions it depends on are recorded in `docs/adr/0001-auction-stored-as-action-log.md` and `docs/adr/0002-identity-is-device-local.md`. The behaviours it keeps, changes and drops from V1 are listed row by row in `docs/v1-behaviour-inventory.md`.

V2 is a rebuild. The V1 source is reachable through the `v1` git tag and is not a reference for structure, naming or tests.

## Problem statement

Mike's dad runs a March Madness Calcutta every year for a group of 10 to 14 family and friends. The group is remote, so each person needs to bid from their own phone or computer while seeing the same auction as everyone else. After the auction, the group wants to follow who is winning for the three weeks of the tournament.

V1 did this, but it failed in the ways that matter most on the night. A player who closed their browser tab could not get back in as themselves. The admin lost admin status on reload. Undoing a bid wiped out everyone's identity. Each of these took live fixes during a test auction, and none of them can be fixed while 14 people wait. V1 also had no way for the admin to help a player whose phone had died, so one absent player could stall the whole auction.

The cause was the design. V1 kept a shared record of which device had claimed which player, and that record had to stay consistent with what each device remembered. V1's automated tests covered the bidding rules and nothing about joining, rejoining or several devices at once.

## Solution

An admin creates an auction and receives two links. The auction link goes to the group. The admin link is private and makes any device that opens it the admin.

Players open the auction link, type their name, and wait in a lobby where they can see who else has joined. The admin presses Start when everyone is in. From then on nobody new can join.

Lots sell one at a time. The winner of the previous lot has first right to open. Turns follow the rotation, and each player bids or passes on their own device when their turn comes. The lot goes to the high bidder once everyone else has passed.

A player who closes the tab and comes back is recognised by their device. A player who comes back on a different device, or after clearing their browser, is asked which player they are and carries on. There is nothing to claim, lock or release.

The admin can undo the most recent bid or pass, and can bid or pass for any player whose turn it is. Those two powers cover mistakes and absent players.

When the last lot sells, the same link shows the leaderboard. Game results arrive from a public feed. Each win earns its owner the team's seed multiplied by the round number. The page also shows the champion owner, which is a separate prize.

## User stories

### Creating an auction

1. As an admin, I want to create an auction without signing in, so that I can start one in under a minute.
2. As an admin, I want to give the auction a name, so that my group can tell it apart from other auctions.
3. As an admin, I want to set the starting balance for all players, with $100 as the default, so that every player begins with the same amount.
4. As an admin, I want the lots for this year's tournament to be filled in already, so that I do not have to enter 68 teams.
5. As an admin, I want an auction link I can copy with one tap, so that I can paste it into the group chat.
6. As an admin, I want a private admin link that I can save, so that I can become the admin again on any device.
7. As an admin, I want the app to tell me to keep the admin link private and to save it, so that I do not lose control of the auction.
8. As a developer, I want to open the admin link from my own laptop, so that I can take over if the admin gets stuck.
9. As a second admin running a different group, I want my auction to be separate from every other auction, so that several groups can use the app in the same year.

### The lobby

10. As a player, I want to join by opening the link and typing my name, so that I do not need an account or an invitation.
11. As a player, I want to see the names of everyone who has joined, so that I know who we are waiting for.
12. As a player, I want the lobby to update as people join, so that I do not need to refresh.
13. As a player, I want to see the lots that will be sold and their order before bidding starts, so that I can plan.
14. As a player, I want to be told if the name I typed is already taken, so that two players do not share a name.
15. As an admin, I want to join as a player the same way everyone else does, so that I can bid in my own auction.
16. As an admin, I want to be able to run an auction without being a player, so that I can run one for another group.
17. As an admin, I want to add a player by name myself, so that someone who will phone in their bids can take part without a device.
18. As an admin, I want to remove a player in the lobby, so that I can fix a typo or a duplicate before bidding starts.
19. As an admin, I want the rotation to be the order in which players joined, so that I have nothing to arrange.
20. As a player, I want to see the rotation in the lobby, so that I know when my turns will come.
21. As an admin, I want a Start button that works once at least two players have joined, so that I cannot start an auction nobody can bid in.
22. As an admin, I want Start to close the lobby for good, so that balances and rotation cannot change during bidding.
23. As a latecomer, I want to be told that the auction has started and that I can watch, so that I understand why I cannot join.

### Getting back in

24. As a player, I want to close the tab and reopen the link and be back in as myself, so that a slip of the thumb does not cost me the auction.
25. As a player, I want a full page reload to leave me in as myself, so that refreshing is always safe.
26. As a player whose device has forgotten me, I want to be asked which player I am and to tap my name, so that I can carry on from a new phone or a cleared browser.
27. As a player who opened the link first from a text message and later from my normal browser, I want the same "which one are you?" step, so that the in-app browser does not lock me out.
28. As a player, I want to be able to be signed in as myself on a phone and a laptop at once, so that I can switch between them.
29. As a player who tapped the wrong name, I want to change which player this device is, so that I can correct it without asking the admin.
30. As an admin, I want to stay the admin after a reload, so that I keep undo and acting as.
31. As an admin whose device has forgotten me, I want to open the admin link and be the admin again, so that the auction is never left without one.
32. As a player, I want a list of the auctions this device has visited, so that I can find the link again without searching the group chat.

### Watching

33. As a spectator, I want to open the auction link and choose to watch, so that I can follow along without being a player.
34. As a spectator, I want to see everything players see except the bid controls, so that I can put the auction on a television.
35. As a spectator, I want to open the link weeks later and see the leaderboard, so that I can check the standings.

### Bidding

36. As a player, I want to see the current lot with each team's name, seed, region, logo, record and conference, so that I know what I am bidding on.
37. As a player, I want a play-in slot shown as one lot naming both teams, so that I understand I get whichever team wins the play-in.
38. As a player, I want a bundle shown as one lot listing all its teams, so that I know I am buying them together.
39. As a player, I want to see who has first right to open a lot, so that I know who we are waiting for.
40. As the opener, I want to open with a bid of $1 or more, so that the lot gets under way.
41. As the opener, I want to be able to pass, so that I am not forced to buy a lot I do not want.
42. As a player, I want the right to open to move to the next player in the rotation when someone passes during opening, so that the lot always finds a first bid.
43. As a player, I want a pass during opening to leave me free to bid on the lot later, so that passing on the open does not put me out.
44. As a player, I want opening to keep going round the rotation until someone bids, so that every lot ends up owned.
45. As a player, I want a player with no money to be left out of opening, so that the turn never lands on someone who cannot bid.
46. As a player, I want turns to follow the rotation from the high bidder once a lot has a bid, so that everyone gets a chance to raise.
47. As a player, I want to bid any whole-dollar amount from the minimum up to my balance, so that I can jump the price when I want to.
48. As a player, I want the app to refuse a bid that is not a whole number, is below the minimum, or is above my balance, so that the rules hold.
49. As a player, I want to pass once a lot has a bid and be out for the rest of that lot, so that the bidding narrows.
50. As a player, I want anyone who cannot afford the next minimum bid to be skipped as if they had passed, so that the auction does not wait on them.
51. As a player, I want the lot to go to the high bidder as soon as nobody else can or will bid, so that the auction moves on by itself.
52. As a player, I want a lot to sell at once when the opening bid is more than anyone else can beat, so that we do not go round for nothing.
53. As a winner, I want the price taken off my balance and the lot added to mine, so that my position is always current.
54. As a winner, I want first right to open the next lot, so that the table rule is followed.
55. As a player, I want the right to open to move on round the rotation when the previous winner has no money left, so that the next lot can start.
56. As a player, I want no clock on my turn, so that the pace is set by the people on the call.

### The auction page

57. As a player, I want bid controls to appear only when it is my turn, so that I cannot bid out of turn by accident.
58. As a player, I want the bid box filled in with the minimum bid, so that the smallest raise is one tap.
59. As a player, I want quick buttons that add $1, $5, $10 or $25 to my bid, so that I can raise fast on a phone.
60. As the opener, I want quick buttons that set an opening bid of $1, $5, $10 or $25, so that opening is one tap.
61. As a player, I want the quick buttons capped at my balance, so that they never produce a bid I cannot make.
62. As a player, I want to see my minimum bid and my balance next to the controls, so that I know my limits.
63. As a player, I want a sound when it becomes my turn, so that I notice even if I have looked away.
64. As a player, I want every button to show that my tap registered, so that I do not tap twice.
65. As a player, I want to see the high bid and who holds it at all times, so that I know where the lot stands.
66. As a player, I want to see whose turn it is, so that I know who we are waiting for.
67. As a player, I want to see who has passed on the current lot, so that I know who is still in.
68. As a player, I want to see every player's balance, so that I can judge how high others can go.
69. As a player, I want to expand a player to see the lots they own and what they paid, so that I can see how the auction is going.
70. As a player, I want a short moment that shows who won the lot and for how much before the next lot appears, so that I do not miss a sale.
71. As a player, I want a history of sold lots with the most recent first, so that I can look back at prices.
72. As a player, I want the whole page to work on a phone held upright, so that I can take part without a computer.
73. As a player, I want to see how many lots are left, so that I can pace my spending.

### Admin powers

74. As an admin, I want to undo the most recent bid or pass, so that I can fix a mistaken tap.
75. As an admin, I want to undo several times in a row, so that I can go back as far as the mistake.
76. As an admin, I want undo to reverse a completed sale, so that a lot sold by mistake comes back up with balances restored.
77. As an admin, I want undo to work after I reload and from any device that has opened the admin link, so that it is always available.
78. As a player, I want to see that the admin undid something, so that a changed screen does not confuse me.
79. As a player, I want to stay in as myself when the admin undoes something, so that undo never throws anyone out.
80. As an admin, I want to bid for the player whose turn it is, so that someone on the phone or with a dead device can still take part.
81. As an admin, I want to pass for the player whose turn it is, so that an absent player does not stall the auction.
82. As an admin, I want the controls for another player's turn to carry that player's name and to look different from my own controls, so that I never mistake them for mine.
83. As an admin who is also a player, I want my own controls on my own turn to look the same as any player's, so that acting as someone else is the exception I notice.
84. As an admin, I want acting as a player to need no mode that I switch on and off, so that I cannot leave it on by mistake.
85. As a player, I want the history to show when the admin entered a bid or pass for someone, so that nobody is surprised afterwards.
86. As an admin, I want to be able to run a whole auction alone by adding named players and acting as each, so that I can rehearse before the real night.
87. As an admin, I want to go back to the create page to start another auction while the old one stays at its link, so that I can run more than one.

### After the auction

88. As a player, I want the auction link to show results as soon as the last lot sells, so that I do not need a second link.
89. As a player, I want a table of every lot with its teams, owner and price, so that I can see the full outcome.
90. As a player, I want a summary of what each player spent, how many lots they own and what balance they had left, so that I can compare strategies.
91. As a player, I want unspent balance to count for nothing, so that the leaderboard reflects only how teams perform.

### The leaderboard

92. As a player, I want each win to earn its owner the team's seed multiplied by the round number, so that the scoring matches the group's rule.
93. As a player, I want the six rounds numbered from the round of 64 as 1 to the championship game as 6, so that later wins are worth more.
94. As a player, I want play-in games to earn nothing, so that a play-in slot is scored like any other team.
95. As the owner of a play-in slot, I want it to carry on as whichever team won the play-in, so that I keep earning from that team.
96. As a player, I want players ranked by total points, so that I can see who is winning the first prize.
97. As a player, I want players with equal points shown as tied at the same rank, so that the app does not invent a tiebreak.
98. As a player, I want to expand a player to see each of their teams and the points each has earned, so that I can see where the points came from.
99. As a player, I want each team marked as alive with wins, not yet played, or eliminated, so that I can see who still has teams in it.
100. As a player, I want a team that has not played yet shown as not yet played and never as eliminated, so that the page is right on the first morning.
101. As a player, I want the loser of a play-in game shown as eliminated, so that the slot shows only the team that advanced.
102. As a player, I want a separate section listing the teams still alive with their owners, so that I can follow the race for the champion owner prize.
103. As a player, I want the champion owner named once the tournament has a winner, so that the second prize is settled.
104. As a player, I want results to update without anyone entering them, so that the leaderboard is current during games.
105. As a player, I want to see how long ago results were last updated, so that I know how fresh they are.
106. As a player, I want a Refresh button that fetches results now, so that I can check right after a game ends.
107. As a player, I want the last known results shown if the feed is unavailable, so that the leaderboard does not go blank.
108. As a player, I want an auction's leaderboard to stay tied to its own tournament year, so that it still reads correctly a year later.
109. As a developer, I want each team matched to its results by a fixed ID, so that a spelling difference in the feed cannot score a team as zero.
110. As a developer, I want to correct a game result by hand without changing the app's screens, so that I can fix the leaderboard if the feed is wrong.
111. As a developer, I want a hand correction to stay in place when the feed next updates, so that the feed does not undo my fix.

### Each year

112. As a developer, I want to produce the year's bracket, with every team, its ID, its details and the lots in selling order, by running one script after Selection Sunday, so that the app is ready for the auction.
113. As a developer, I want a script that fills an auction with players and sold lots, so that I can check the leaderboard without running an auction by hand.

## Implementation decisions

### Stack

- React, TypeScript, Vite and Tailwind for the app. Firebase for the rest. Firestore holds auctions and results, Firebase Hosting serves the app, and one Cloud Function relays the results feed.
- No client state library. No interchangeable local and remote back ends. The app has one mode, which is several devices sharing an auction through Firestore.
- The existing Firebase project and hosting site carry over.

### How an auction is stored

- An auction is its ordered list of actions, per ADR 0001. The current state is always computed from that list and is never stored.
- The whole list lives in one Firestore document per auction. An auction produces a few thousand small actions at most.
- The actions are: the auction was created, with its name, starting balance and tournament year. A player joined, or the admin added or removed one. The auction started. A player bid. A player passed. The admin undid.
- A bid or pass records which player it belongs to and whether the admin entered it.
- An undo cancels the most recent bid or pass that has not already been undone. Undo cannot go back past Start, and there is no redo.
- A device adds an action inside a transaction. It reads the current list, checks that the action is legal against it, and appends. If two devices submit at once, the second is checked against the list that includes the first, and is refused if it is no longer legal.

### The auction rules module

- One module with no dependencies on Firebase, the browser or the clock. It takes a list of actions and the year's lots and returns the auction as it stands.
- What it returns is enough to draw every screen. That includes the stage of the auction, the players in rotation with their balances and lots, the current lot, the high bid and its holder, who has passed, whose turn it is, the minimum bid, the sold lots with owners and prices, and a readable history.
- The same module answers whether a given action is legal for a given list. The screens and the transaction both use that one answer.
- An illegal action never changes the state. The module reports why it was refused.
- The rules it implements are those in section D of the inventory as marked there, and the "Bidding" user stories above.

### Identity

- Per ADR 0002, a device remembers which player it is for each auction, and whether it is the admin. Nothing about devices is stored in the auction.
- A device with no memory of an auction is shown the join form in the lobby, or "which one are you?" with the player list after Start. Both offer watching as a choice.
- Choosing a player writes that choice to the device and nothing else. Any number of devices may be the same player.
- The admin link carries a key created with the auction. Opening it marks the device as admin for that auction.
- Firestore is open to anyone with the link. This is accepted and recorded in ADR 0002. Do not add locks, claims or presence tracking.

### The auction connection module

- One module is the only thing the screens use to reach an auction. It can create an auction, open one by its link, report who this device is, join, choose a player, submit an action, and deliver the current state whenever the list changes.
- It owns the device's memory and the Firestore reads and writes. The screens hold no auction state of their own.
- It keeps the list of auctions this device has visited.

### Bracket data

- One bracket per tournament year, built by a developer script after Selection Sunday and shipped with the app.
- Each team has a fixed ID, name, seed, region, logo, record and conference.
- The bracket lists the lots in selling order. Within each region the order is the 14, 15 and 16 seed bundle, then the 12 and 13 seed bundle, then seeds 11 down to 1. That is 13 lots per region and 52 in total.
- A play-in slot is one entry holding both teams. It sits wherever its seed sits, inside a bundle or as a lot by itself.
- There is no lot editor and no import or export.
- An auction records its tournament year when it is created and uses that year's bracket and results for good.

### Results

- A Cloud Function relays the public NCAA bracket feed, because browsers cannot call the feed directly.
- A results reader with no dependencies turns the feed's response into results keyed by team ID. For each team it gives the rounds won and whether the team is eliminated.
- Results are stored once per tournament year and shared by every auction for that year. A stored copy younger than ten minutes is reused. An open leaderboard checks again every five minutes. The Refresh button always fetches.
- If a fetch fails, the stored copy is shown with its age.
- A developer can store a correction for a game by hand. The reader's output never replaces a correction.

### The leaderboard module

- One module with no dependencies. It takes an auction's state and a year's results and returns the ranked leaderboard with ties, each player's teams with points and status, the teams still alive with owners, and the champion owner if there is one.

### Screens

- Create auction. Lobby. "Which one are you?". Auction. Results and leaderboard. Recent auctions.
- The auction and results screens share one link. Which one shows depends on the stage of the auction.
- Screens are thin. They draw what the connection module gives them and send actions back.
- Phone in portrait is the first layout to get right. Desktop is the same content with more room.
- When it is another player's turn, the admin sees controls labelled with that player's name and styled differently from the admin's own controls. There is no "act as" mode.

## Testing decisions

A good test here states what happened and what should now be true, in the words of the glossary. It does not mention how the module stores or computes anything. A rules test reads as a list of actions followed by what the auction looks like. A connection test reads as what several devices did and what each of them now sees.

There are two seams.

### Seam 1, the pure modules

- The auction rules module is tested by giving it action lists and checking the state it returns. This covers every rule in the "Bidding" stories, plus joining, removal in the lobby, Start, undo at every stage including across a sale, acting as, and refusal of illegal actions with the reason.
- The leaderboard module is tested with auction states and results. This covers points per round, play-in slots, ties, status of each team, and the champion owner.
- The results reader is tested against saved copies of the real feed. These include a bracket before any game, one during the play-in games, one mid-tournament and one complete.
- These tests need no Firebase and no browser, and there will be several hundred of them.

### Seam 2, the auction connection module against the Firebase emulator

- Tests start several instances of the module, each with its own device memory, against the local Firestore emulator.
- They cover creating an auction and opening it from another device. Joining and seeing others join. Closing and reopening with memory intact. Reopening with empty memory and choosing a player. Two devices as the same player. Opening the admin link on a second device. Two devices submitting at the same moment. Undo reaching every device and leaving every device's identity intact. Acting as a player from the admin device.
- These tests are the direct guard against the V1 failures listed in section H of the inventory.

### Not automated

- The screens have no component tests. Before the 2027 tournament there is one scripted full dry run with real people, and a check of the join and rejoin flow on an iPhone in Safari, an Android phone in Chrome, and a link opened from a text message.

### Prior art

- None in the V2 tree. The V1 tests are not a model. Sections D and H of the inventory are the list of cases to cover.

## Out of scope

- Accounts, sign-in, passwords, and any protection against a person choosing another player's name.
- Per-player links.
- Joining after Start, and changing the rotation or balances after Start.
- Reordering the rotation or shuffling it.
- A turn timer.
- Pause and resume, skipping a lot, awarding a lot by hand, and editing a balance.
- A lot editor, a choice of bundling, and import or export of setup.
- KenPom rankings and historical odds by seed.
- Real money, buy-ins and payouts. The app reports points and the champion owner, and the group settles up elsewhere.
- A tiebreak rule.
- An in-app editor for game results.
- CSV export, keyboard shortcuts, low-balance colouring, and hover text.
- A test mode and a Simulate button. Admin-added players and the developer script replace them.
- Tournaments other than the NCAA men's basketball tournament.

## Further notes

- The target is a working app by late February 2027, which leaves time for the dry run before the bracket is announced in mid-March.
- Expected use in 2027 is about five auctions of up to 14 players each.
- Three behaviours here were not discussed in the grilling session and are assumptions. A name already in use in the lobby is refused. The admin can remove a player in the lobby. Undo has no redo. Change any of them if they are wrong.
- During grilling the suggestion was to build the riskiest part first. That part is creating an auction, sharing the link, joining, rejoining and the admin link, tried on real phones before any bidding exists. Mike has left build order to the ticketing step, so treat this as input and not a constraint.
- Before implementation starts, remove the V1 source from the `v2` branch and rewrite the Stack and Architecture sections of `CLAUDE.md`, which still describe V1.
