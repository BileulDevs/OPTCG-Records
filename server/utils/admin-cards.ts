import type { H3Event } from 'h3'
import { z } from 'zod'
import {
  CardIdSchema,
  type CardInput,
  CardInputSchema,
} from '#shared/schemas/card'

/** A 400 in the shape of a validation error, so the API lists it in details. */
export function invalidField(path: string, message: string): Error {
  return createError({
    statusCode: 400,
    data: { issues: [{ path: [path], message }] },
  })
}

export async function readCardBody(event: H3Event): Promise<CardInput> {
  const card = await readValidatedBody(event, CardInputSchema.parse)
  return { ...card, source: 'MANUAL' }
}

export async function readCardId(event: H3Event): Promise<string> {
  const { id } = await getValidatedRouterParams(
    event,
    z.object({ id: CardIdSchema }).parse,
  )
  return id
}

/** Id of the set row of a card; the set must exist. */
export async function setIdOf(card: CardInput): Promise<number> {
  const set = await prisma.cardSet.findUnique({ where: { code: card.set } })
  if (!set) throw invalidField('set', `Unknown set ${card.set}`)
  return set.id
}

export function cardNotFound(id: string): Error {
  return createError({ statusCode: 404, message: `Card ${id} not found` })
}
