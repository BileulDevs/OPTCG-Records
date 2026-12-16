import { SetCodeSchema } from '#shared/schemas/card'

export default defineEventHandler((event) =>
  serveWebp(
    event,
    useRuntimeConfig(event).setImagesDir,
    (name) => SetCodeSchema.safeParse(name).success,
  ),
)
