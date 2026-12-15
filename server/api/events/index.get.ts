// GET /api/events: every event with its number of prints (a handful, so no pagination).
import type { EventResponse } from '#shared/schemas/card'

export default defineEventHandler((): Promise<EventResponse[]> => listEvents())
