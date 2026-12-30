const MAX_AGE_SECONDS = 7 * 24 * 3600
/** Each request draws the picture again: far slower than any other answer. */
const MAX_REQUESTS = 20

/** Link preview of /decklist: ?cards= holds the ids of its three cards. */
export default defineEventHandler(async (event) => {
  limitRequests(event, 'deck-image', MAX_REQUESTS)
  const cards = String([getQuery(event).cards].flat()[0] ?? '')
  const image = await deckImage(
    useRuntimeConfig(event).imagesDir,
    cards.split(','),
  )
  setResponseHeaders(event, {
    'Content-Type': 'image/jpeg',
    'Cache-Control': `public, max-age=${MAX_AGE_SECONDS}`,
  })
  return image
})
