import { cleanName } from '#shared/deck-name'

const MAX_AGE_SECONDS = 7 * 24 * 3600

/** Link preview of /decklist: ?name= is the name of the list. */
export default defineEventHandler(async (event) => {
  const name = cleanName(String([getQuery(event).name].flat()[0] ?? ''))
  const image = await deckImage(name)
  setResponseHeaders(event, {
    'Content-Type': 'image/jpeg',
    'Cache-Control': `public, max-age=${MAX_AGE_SECONDS}`,
  })
  return image
})
