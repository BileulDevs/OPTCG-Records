import type { EventResponse } from '#shared/schemas/card'

export default defineEventHandler(
  async (event): Promise<EventResponse> =>
    (await getEventOr404(event)).response,
)
