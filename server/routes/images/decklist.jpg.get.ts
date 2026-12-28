const MAX_AGE_SECONDS = 7 * 24 * 3600

/** Link preview of /decklist: ?cards= holds the ids of its three cards. */
export default defineEventHandler(async (event) => {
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
