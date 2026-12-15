// GET /api/events/:code: one event, or a 404.
import type { EventResponse } from '#shared/schemas/card'

export default defineEventHandler(
  async (event): Promise<EventResponse> =>
    (await getEventOr404(event)).response,
)
