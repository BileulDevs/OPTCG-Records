// GET /images/sets/OP-01.webp: the product image of a set.
import { SetCodeSchema } from '#shared/schemas/card'

export default defineEventHandler((event) =>
  serveWebp(
    event,
    useRuntimeConfig(event).setImagesDir,
    (name) => SetCodeSchema.safeParse(name).success,
  ),
)
