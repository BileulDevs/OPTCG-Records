// GET /api/restrictions/banlist: the official banlist, in force then lifted (a few dozen, so
// no pagination).
import type { RestrictionResponse } from '#shared/schemas/restrictions'

export default defineEventHandler((): Promise<RestrictionResponse[]> =>
  listRestrictions(),
)
