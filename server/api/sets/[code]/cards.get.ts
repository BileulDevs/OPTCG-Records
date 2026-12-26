// GET /api/sets/:code/cards: the prints of a set, with the filters, sort and pagination of
// GET /api/cards; the set parameter is replaced by the route's. A set's page keeps every
// print of its numbers: with includeReleased, those released elsewhere stay, with the prints
// of other numbers released in it.
import {
  type CardListResponse,
  CardListQuerySchema,
} from '#shared/schemas/card-list'

export default defineEventHandler(async (event): Promise<CardListResponse> => {
  const set = await getSetOr404(event)
  const query = await getValidatedQuery(event, CardListQuerySchema.parse)
  const own = { set: { code: set.code } }
  const prints = query.includeReleased
    ? { OR: [own, { releasedIn: { has: set.code } }] }
    : own
  return listSetCards({ ...query, set: undefined }, set.code, prints)
})
