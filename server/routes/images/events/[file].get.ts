// GET /images/events/CS-2024.webp: the poster of an event (npm run set-images).
import { EventCodeSchema } from '#shared/schemas/card'

export default defineEventHandler((event) =>
  serveWebp(
    event,
    useRuntimeConfig(event).eventImagesDir,
    (name) => EventCodeSchema.safeParse(name).success,
  ),
)
