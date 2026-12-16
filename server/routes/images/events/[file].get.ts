import { EventCodeSchema } from '#shared/schemas/card'

export default defineEventHandler((event) =>
  serveWebp(
    event,
    useRuntimeConfig(event).eventImagesDir,
    (name) => EventCodeSchema.safeParse(name).success,
  ),
)
