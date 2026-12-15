// GET /images/don/en/OP17-DON01: a DON!! image in the folder of its language,
// data/images/don/en/OP17/OP17-DON01.webp.
export default defineEventHandler((event) => {
  const id = getRouterParam(event, 'id') ?? ''
  if (!id.includes('-DON')) throw imageNotFound()
  return servePrintImage(
    event,
    useRuntimeConfig(event).donImagesDir,
    getRouterParam(event, 'lang') ?? '',
    id,
  )
})
