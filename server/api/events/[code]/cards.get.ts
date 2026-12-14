// GET /api/events/:code/cards: the prints of an event, with the filters, sort and pagination
// of GET /api/cards; the event parameter is replaced by the route's. ?pack=<name> keeps the
// prints of one of its packs (a 400 for a pack it does not have).
import { z } from 'zod'
import {
  type CardListResponse,
  CardListQuerySchema,
} from '#shared/schemas/card-list'

const PackQuerySchema = z.object({ pack: z.string().min(1).optional() })

export default defineEventHandler(async (event): Promise<CardListResponse> => {
  const found = await getEventOr404(event)
  const query = await getValidatedQuery(event, CardListQuerySchema.parse)
  const { pack: name } = await getValidatedQuery(event, PackQuerySchema.parse)
  const pack = name && found.packs.find((p) => p.name === name)
  if (name && !pack) {
    throw createError({
      statusCode: 400,
      message: `Event ${found.response.code} has no pack ${name}`,
    })
  }
  return listCards(
    { ...query, event: [found.response.code] },
    pack ? packWhere(found.response.code, pack) : undefined,
  )
})
