// The lots of the 2026 bracket, for tests that sell the real thing.

import { bracketFor } from '../bracket/bracket'

/** The IDs of the 2026 lots, in selling order. */
export const LOTS_2026 = bracketFor(2026)?.lots.map((lot) => lot.id) ?? []
