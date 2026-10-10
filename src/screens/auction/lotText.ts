// A lot's teams in one line of text, for the lists where a lot gets a single
// row: the lots a player owns, and the history.

import { teamsInEntry, type Lot } from '../../bracket/bracket'

/**
 * The names of a lot's teams, for example "Furman, Siena, Howard or Wagner".
 * A play-in slot is one entry naming both of its teams.
 */
export function teamNames(lot: Lot): string {
  return lot.entries
    .map((entry) =>
      teamsInEntry(entry)
        .map((team) => team.name)
        .join(' or '),
    )
    .join(', ')
}
