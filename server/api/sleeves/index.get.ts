import { z } from 'zod'
import { CardListQuerySchema } from '#shared/schemas/card-list'
import type { SleeveResponse } from '#shared/schemas/sleeve'

const QuerySchema = z.object({
  character: CardListQuerySchema.shape.character,
})

export default defineEventHandler(async (event): Promise<SleeveResponse[]> => {
  const { character } = await getValidatedQuery(event, QuerySchema.parse)
  return listSleeves(character)
})
