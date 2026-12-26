import {
  type CardListResponse,
  CardListQuerySchema,
} from '#shared/schemas/card-list'

export default defineEventHandler(async (event): Promise<CardListResponse> => {
  const query = await getValidatedQuery(event, CardListQuerySchema.parse)
  const [code, ...others] = query.set ?? []
  return code && !others.length ? listSetCards(query, code) : listCards(query)
})
