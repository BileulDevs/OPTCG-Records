import type { RestrictionResponse } from '#shared/schemas/restrictions'

export default defineEventHandler((): Promise<RestrictionResponse[]> =>
  listRestrictions(),
)
