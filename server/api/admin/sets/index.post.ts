import { SetInputSchema, type SetResponse } from '#shared/schemas/card'

export default defineEventHandler(async (event): Promise<SetResponse> => {
  const { code, name } = await readValidatedBody(event, SetInputSchema.parse)
  const row = await onPrismaError(
    prisma.cardSet.create({ data: { code, name }, select: SET_SELECT }),
    {
      P2002: () =>
        createError({
          statusCode: 409,
          message: `Set ${code} already exists: rename it with PUT /api/admin/sets/${code}`,
        }),
    },
  )
  await clearApiCache()
  setResponseStatus(event, 201)
  setResponseHeader(event, 'Location', `/api/sets/${code}`)
  return describeSet(row)
})
