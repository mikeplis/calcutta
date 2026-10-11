# 14: Script to fill an auction

**What to build:** A developer runs one command and gets a link to a completed auction with players and every lot sold, to check the results page and leaderboard without bidding by hand. This replaces V1's test mode and Simulate button, which are not part of the app. Covers spec story 113.

**Blocked by:** 07

**Status:** resolved

- [x] The command takes a number of players and a tournament year and prints the auction link and admin link.
- [x] It builds the auction by submitting ordinary actions, so the result is a legal auction by the rules module.
- [x] It works against the emulator and against the deployed project, and says which one it is writing to.
- [x] Nothing in the app's screens refers to it.
- [x] The README says how to run it.
