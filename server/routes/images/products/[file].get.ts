export default defineEventHandler((event) =>
  serveWebp(event, useRuntimeConfig(event).productImagesDir, isImageSlug),
)
