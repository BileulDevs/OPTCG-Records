import type { SleeveResponse } from '#shared/schemas/sleeve'

export default defineEventHandler((event): Promise<SleeveResponse> =>
  getSleeveOr404(event),
)
