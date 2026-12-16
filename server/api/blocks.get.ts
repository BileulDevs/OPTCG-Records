// GET /api/blocks: the block rotation of the Standard Regulation and its exceptions.
import { blockRotation } from '#shared/block-rotation'
import type { BlocksResponse } from '#shared/schemas/banlist'

export default defineEventHandler(async (): Promise<BlocksResponse> => {
  const prints = await prisma.card.findMany({
    where: { block: { not: null } },
    select: { code: true, type: true, block: true, specialRarities: true },
  })
  const today = new Date().toISOString().slice(0, 10)
  const { exceptions, ...rotation } = blockRotation(prints, today)
  const card = await describeCards(exceptions.map((e) => e.code))
  return {
    ...rotation,
    exceptions: exceptions.map(({ code, ...rest }) => ({
      ...card(code),
      ...rest,
    })),
  }
})
