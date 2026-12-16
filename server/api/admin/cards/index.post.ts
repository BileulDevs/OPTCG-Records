import type { CardItem } from '#shared/schemas/card'
import { cardId, toCardData } from '#shared/card-data'

export default defineEventHandler(async (event): Promise<CardItem> => {
  const card = await readCardBody(event)
  const id = cardId(card)
  const row = await onPrismaError(
    prisma.card.create({
      data: toCardData(card, await setIdOf(card)),
      include: CARD_INCLUDE,
    }),
    {
      P2002: () =>
        createError({
          statusCode: 409,
          message: `Card ${id} already exists: update it with PUT /api/admin/cards/${id}`,
        }),
    },
  )
  await clearApiCache()
  setResponseStatus(event, 201)
  setResponseHeader(
    event,
    'Location',
    `/api/cards/${row.code}${row.artVariant ? `?variant=${row.artVariant}` : ''}`,
  )
  return toCardItem(row)
})
