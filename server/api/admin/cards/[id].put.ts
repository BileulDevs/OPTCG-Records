import type { CardItem } from '#shared/schemas/card'
import { cardId, toCardData } from '#shared/card-data'

export default defineEventHandler(async (event): Promise<CardItem> => {
  const id = await readCardId(event)
  const card = await readCardBody(event)
  // The id is the card number and variant: changing them is a new print (POST).
  if (cardId(card) !== id) {
    throw invalidField(
      'code',
      `code and artVariant give ${cardId(card)}, not the ${id} of the URL`,
    )
  }
  const row = await onPrismaError(
    prisma.card.update({
      where: { id },
      data: toCardData(card, await setIdOf(card)),
      include: CARD_INCLUDE,
    }),
    { P2025: () => cardNotFound(id) },
  )
  await clearApiCache()
  return toCardItem(row)
})
