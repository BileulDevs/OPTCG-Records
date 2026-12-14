import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { z } from 'zod'
import { imageFile } from '#shared/card-values'
import { SetCodeSchema, type SetResponse } from '#shared/schemas/card'
import type { H3Event } from 'h3'

export const SET_SELECT = {
  code: true,
  name: true,
  releasedAt: true,
  _count: { select: { cards: true, products: true } },
} as const

/** Sets without a product image, shown with one of their cards instead. */
const SET_IMAGE_CARDS: Record<string, string> = {
  P: 'P-033',
  TR: 'TR-001',
  WT100: 'WTL-001',
}

/**
 * Address of the image of a set: its product image (npm run set-images), or the card
 * chosen in SET_IMAGE_CARDS, or null. Checked on disk, so the site never asks for a
 * missing image.
 */
function setImage(code: string): string | null {
  const config = useRuntimeConfig()
  const card = SET_IMAGE_CARDS[code]
  if (card) {
    // The English image, else the Japanese one (WTL-001 came out in Japan only).
    const lang = (['EN', 'JP'] as const).find((l) =>
      existsSync(join(resolve(config.imagesDir), imageFile(card, l))),
    )
    return lang ? `/images/cards/${lang.toLowerCase()}/${card}.webp` : null
  }
  return existsSync(join(resolve(config.setImagesDir), `${code}.webp`))
    ? `/images/sets/${code}.webp`
    : null
}

export function toSetResponse(
  row: {
    code: string
    name: string | null
    releasedAt: Date | null
    _count: { cards: number; products: number }
  },
  releasedCount: number,
): SetResponse {
  return {
    code: row.code,
    name: row.name,
    cardCount: row._count.cards,
    releasedCount,
    productCount: row._count.products,
    releasedAt: row.releasedAt?.toISOString().slice(0, 10) ?? null,
    image: setImage(row.code),
  }
}

/**
 * Prints that came out in each set: those of its card numbers and those released in it from
 * another number (releasedIn), by set code; one set only when a code is given.
 */
async function releasedCounts(code?: string): Promise<Map<string, number>> {
  const only = code ?? null
  const rows = await prisma.$queryRaw<{ code: string; count: number }[]>`
    SELECT s.code, count(c.id)::int AS count
    FROM "CardSet" AS s
    JOIN "Card" AS c ON c."setId" = s.id OR s.code = ANY(c."releasedIn")
    WHERE ${only}::text IS NULL OR s.code = ${only}
    GROUP BY s.code`
  return new Map(rows.map((r) => [r.code, r.count]))
}

/** Every set, by code. */
export async function listSets(): Promise<SetResponse[]> {
  const [rows, counts] = await Promise.all([
    prisma.cardSet.findMany({ select: SET_SELECT, orderBy: { code: 'asc' } }),
    releasedCounts(),
  ])
  return rows.map((row) => toSetResponse(row, counts.get(row.code) ?? 0))
}

/** The :code route parameter, validated as a set code (400 otherwise). */
export async function readSetCode(event: H3Event): Promise<string> {
  const { code } = await getValidatedRouterParams(
    event,
    z.object({ code: SetCodeSchema }).parse,
  )
  return code
}

/** The set named by the :code route parameter, or a 404. */
export async function getSetOr404(event: H3Event): Promise<SetResponse> {
  const code = await readSetCode(event)
  const row = await prisma.cardSet.findUnique({
    where: { code },
    select: SET_SELECT,
  })
  if (!row) throw setNotFound(code)
  return describeSet(row)
}

/** One set row as the API returns it, with its count of prints released in it. */
export async function describeSet(
  row: Parameters<typeof toSetResponse>[0],
): Promise<SetResponse> {
  const counts = await releasedCounts(row.code)
  return toSetResponse(row, counts.get(row.code) ?? 0)
}

export function setNotFound(code: string): Error {
  return createError({ statusCode: 404, message: `Set ${code} not found` })
}
