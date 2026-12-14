// GET /images/cards/en/OP01-001.webp: a card image in the folder of its language,
// data/images/cards/en/OP01/OP01-001.webp (npm run images, then npm run convert-webp), 600 px wide.
export default defineEventHandler((event) => {
  const file = getRouterParam(event, 'file') ?? ''
  if (!file.endsWith('.webp')) throw imageNotFound()
  return servePrintImage(
    event,
    useRuntimeConfig(event).imagesDir,
    getRouterParam(event, 'lang') ?? '',
    file.slice(0, -'.webp'.length),
  )
})
