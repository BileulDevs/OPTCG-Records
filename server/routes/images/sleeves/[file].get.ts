export default defineEventHandler((event) =>
  serveWebp(event, useRuntimeConfig(event).sleeveImagesDir, isImageSlug),
)
