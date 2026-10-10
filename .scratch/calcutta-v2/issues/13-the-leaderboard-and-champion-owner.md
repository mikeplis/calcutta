# 13: The leaderboard and champion owner

**What to build:** The results page shows who is winning as the tournament is played, and who wins the two prizes. Covers spec stories 92 to 108.

**Blocked by:** 11, 12

**Status:** ready-for-agent

- [ ] Each win earns the team's owner the team's seed multiplied by the round number.
- [ ] A play-in slot scores as whichever of its teams won the play-in.
- [ ] Unspent balance earns nothing.
- [ ] Players are ranked by total points. Players with equal points share a rank and are shown as tied.
- [ ] Each player expands to show their teams, the points each has earned, and each team's status.
- [ ] A team's status is one of three: alive with at least one win, not yet played, or eliminated. The three look different.
- [ ] A separate section lists the teams still alive with their owners.
- [ ] Once the tournament has a winner, that section names the champion owner.
- [ ] The page shows how long ago results were updated, checks again every five minutes while open, and has a Refresh button that fetches now.
- [ ] When results cannot be fetched, the page shows the last stored results and their age.
- [ ] An auction always uses the results for its own tournament year.
- [ ] The leaderboard sits above the auction results from ticket 11 on the same page.
- [ ] Leaderboard tests are pure and cover points per round, play-in slots, ties, each status, and the champion owner.
