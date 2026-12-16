import type { SleeveResponse } from '#shared/schemas/sleeve'

export default defineEventHandler((): Promise<SleeveResponse[]> =>
  listSleeves(),
)
