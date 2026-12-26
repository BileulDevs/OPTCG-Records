// GET /api/sets/:code/cards: the prints of a set, with the filters, sort and pagination of
// GET /api/cards; the set parameter is replaced by the route's. ?all=true lists every print
// of its numbers, those that came out elsewhere too, with what came out in it.
import { z } from 'zod'
import {
  type CardListResponse,
  CardListQuerySchema,
} from '#shared/schemas/card-list'

const AllQuerySchema = z.object({ all: z.enum(['true', 'false']).optional() })

export default defineEventHandler(async (event): Promise<CardListResponse> => {
  const { code } = await getSetOr404(event)
  const query = await getValidatedQuery(event, CardListQuerySchema.parse)
  const { all } = await getValidatedQuery(event, AllQuerySchema.parse)
  return all === 'true'
    ? listSetCards({ ...query, set: undefined }, code, {
        OR: [{ set: { code } }, { releasedIn: { has: code } }],
      })
    : listSetCards({ ...query, set: [code] }, code)
})
