# 05: The year's bracket and lots

**What to build:** A developer runs one script after Selection Sunday and the app has that year's bracket: every team with a fixed ID and its details, and the lots in selling order. Players see the lots in the lobby. Covers spec stories 4, 13 and 112.

**Blocked by:** 02

**Status:** ready-for-agent

- [ ] The script produces a bracket for a given tournament year from the public NCAA feed and ships it with the app.
- [ ] Each team has a fixed ID, name, seed, region, logo, record and conference. No KenPom data and no historical odds.
- [ ] Lots are in this order within each region: the 14, 15 and 16 seed bundle, then the 12 and 13 seed bundle, then seeds 11 down to 1. That gives 13 lots per region and 52 in total.
- [ ] A play-in slot is one entry holding both teams, placed where its seed sits.
- [ ] An auction uses the bracket for the tournament year recorded when it was created.
- [ ] The lobby shows the lots in selling order with their teams.
- [ ] The 2026 bracket is included so there is real data to build against until the 2027 bracket exists.
- [ ] Tests check the lot count, the order, the bundles and the play-in slots for the included bracket.
