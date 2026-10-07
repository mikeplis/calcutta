# Calcutta

An app for running a March Madness Calcutta: a group of people bid play money for ownership of tournament teams in a live auction, then follow a leaderboard as the tournament plays out.

## Language

### People

**Player**:
A person taking part in an auction, with a balance to bid with and the lots they have won.
_Avoid_: Participant, bidder, user

**Admin**:
The person who created the auction and runs it. The admin is usually also a player.
_Avoid_: Host, commissioner, owner

**Acting as**:
The admin taking a turn on behalf of another player. The bid or pass counts as that player's, not the admin's.
_Avoid_: Impersonating, proxy bidding

**Spectator**:
Someone viewing an auction or its leaderboard without being a player. Spectators can see everything and do nothing.
_Avoid_: Viewer, guest

### The auction

**Auction**:
One group's sale of a single year's tournament field, from lobby through the last lot. It is reached by one URL shared by everyone in the group.
_Avoid_: Game, room, draft, session

**Lobby**:
The stage of an auction before bidding starts, when players join and can see who else is in.
_Avoid_: Waiting room, setup

**Rotation**:
The fixed order of players that turns follow, wrapping from the last player back to the first.
_Avoid_: Turn order, clockwise order, seating

**Lot**:
The unit that is sold: one team, a bundle, or a play-in slot. Every lot ends up owned by exactly one player.
_Avoid_: Item

**Bundle**:
A lot made of several teams from the same region sold together (seeds 14/15/16, and seeds 12/13).
_Avoid_: Group, package

**Play-in slot**:
A place in the bracket contested by two teams in a play-in game. It is sold as one thing; its owner ends up with whichever team wins the play-in.
_Avoid_: First Four team, TBD team

**Balance**:
The play money a player has left to bid with. It has no value once the auction ends.
_Avoid_: Budget, bankroll, funds

**Opening**:
The stage of a lot before any bid has been made. The right to open starts with the opener and goes round the rotation until someone bids.

**Opener**:
The player who has first right to open a lot: the winner of the previous lot.

**Bid**:
An offer of a whole-dollar amount for the current lot, higher than the current high bid.
_Avoid_: Raise, offer

**Pass**:
Declining to bid on your turn. Once a lot has a bid, passing puts you out for the rest of that lot; during opening it only moves the turn on.
_Avoid_: Fold, skip

**Undo**:
The admin reversing the most recent bid or pass, as if it had not happened.

### The tournament

**Round**:
A stage of the tournament numbered 1 (round of 64) to 6 (championship game). Play-in games are not a round.

**Points**:
What a team earns its owner for a win: the team's seed multiplied by the round number.
_Avoid_: Score

**Leaderboard**:
Players ranked by total points across all the teams they own. Finishing top is the first prize.
_Avoid_: Standings

**Champion owner**:
The player who owns the team that wins the tournament. This is a second prize, separate from the leaderboard.
_Avoid_: Tournament winner
