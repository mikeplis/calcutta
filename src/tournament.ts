import { latestBracketYear } from './bracket/bracket'

/**
 * The tournament year a new auction is created for: the newest year the app
 * ships a bracket for. An auction records it when it is created and keeps it
 * for good, so it goes on using that year's bracket.
 */
export const CURRENT_TOURNAMENT_YEAR = latestBracketYear()
