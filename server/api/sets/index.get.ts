import type { SetResponse } from '#shared/schemas/card'

export default defineEventHandler((): Promise<SetResponse[]> => listSets())
