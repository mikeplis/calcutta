// The app's one Cloud Function. It relays the public NCAA bracket feed,
// because the feed sends no CORS headers and a browser cannot call it.
//
// Hosting sends /api/bracket-feed/<year> here (see firebase.json), so the app
// calls it on its own origin.

// @ts-check

import { onRequest } from 'firebase-functions/v2/https'
import { relayBracketFeed, yearIn } from './relay.js'

export const bracketFeed = onRequest({ region: 'us-central1', maxInstances: 2, timeoutSeconds: 30 }, async (request, response) => {
  if (request.method !== 'GET') {
    response.status(405).json({ error: 'Use GET.' })
    return
  }
  const year = yearIn(request.path)
  if (year === null) {
    response.status(400).json({ error: 'Ask for a tournament year, for example /api/bracket-feed/2026.' })
    return
  }

  const { status, body } = await relayBracketFeed(year)
  // Browsers always ask again. Hosting's CDN may answer the plain path for 30
  // seconds, so the devices of one auction checking together are one call to
  // the feed. The Refresh button adds `?fresh=<time>`, which the CDN has never
  // seen and so passes on to here, and its answer is not kept.
  const cacheable = status === 200 && request.query.fresh === undefined
  response.set('Cache-Control', cacheable ? 'public, max-age=0, s-maxage=30' : 'no-store')
  response.status(status).json(body)
})
