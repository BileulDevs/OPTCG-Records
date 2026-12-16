import type { EventResponse } from '#shared/schemas/card'

export default defineEventHandler((): Promise<EventResponse[]> => listEvents())
