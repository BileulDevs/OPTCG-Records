// GET /images/sleeves/sleeve-15-enel.webp: the art of a sleeve.
export default defineEventHandler((event) =>
  serveWebp(event, useRuntimeConfig(event).sleeveImagesDir, isImageSlug),
)
