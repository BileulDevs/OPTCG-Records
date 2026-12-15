// GET /images/products/dp01.webp: the image of a product.
export default defineEventHandler((event) =>
  serveWebp(event, useRuntimeConfig(event).productImagesDir, isImageSlug),
)
