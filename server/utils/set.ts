import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { z } from 'zod'
import { imageFile } from '#shared/card-values'
import { productSetCodes } from '#shared/released-in'
import { SetCodeSchema, type SetResponse } from '#shared/schemas/card'
import type { Prisma } from '../generated/prisma/client.ts'
import type { H3Event } from 'h3'

export const SET_SELECT = {
  code: true,
  name: true,
  releasedAt: true,
  _count: { select: { cards: true } },
} as const

const SET_IMAGE_CARDS: Record<string, string> = {
  P: 'P-033',
  TR: 'TR-001',
  WT100: 'WTL-001',
}

/** Checked on disk, so the site never asks for a missing image. */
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

type PrintCounts = Pick<SetResponse, 'releasedCount' | 'allCount'>

export function toSetResponse(
  row: {
    code: string
    name: string | null
    releasedAt: Date | null
    _count: { cards: number }
  },
  counts: PrintCounts = { releasedCount: 0, allCount: 0 },
): SetResponse {
  return {
    code: row.code,
    name: row.name,
    cardCount: row._count.cards,
    ...counts,
    releasedAt: row.releasedAt?.toISOString().slice(0, 10) ?? null,
    image: setImage(row.code),
  }
}

/**
 * The prints that came out in these sets: those of other numbers released in them, and those
 * of their numbers found in their products, so not the promos, prizes and later reprints. A
 * set without a product (promos, trophies) keeps its numbers released in no other set.
 * printCounts counts by the same rule.
 */
export async function releasedWhere(
  codes: string[],
): Promise<Prisma.CardWhereInput> {
  const names = await distinctValues('obtainedFrom')
  return {
    OR: [
      { releasedIn: { hasSome: codes } },
      ...codes.map((code) => {
        const products = names.filter((n) => productSetCodes(n).includes(code))
        return {
          set: { code },
          ...(products.length
            ? { obtainedFrom: { hasSome: products } }
            : { releasedIn: { isEmpty: true } }),
        }
      }),
    ],
  }
}

/** The counts of each set, by code; one set only when a code is given. */
async function printCounts(code?: string): Promise<Map<string, PrintCounts>> {
  const only = code ?? null
  const rows = await prisma.$queryRaw<
    {
      code: string
      own: boolean
      elsewhere: boolean
      obtainedFrom: string[]
      count: number
    }[]
  >`
    SELECT s.code, c."setId" = s.id AS own, c."releasedIn" <> '{}' AS elsewhere,
      c."obtainedFrom", count(*)::int AS count
    FROM "CardSet" AS s
    JOIN "Card" AS c ON c."setId" = s.id OR s.code = ANY(c."releasedIn")
    WHERE ${only}::text IS NULL OR s.code = ${only}
    GROUP BY 1, 2, 3, 4`
  const sum = (list: { count: number }[]) =>
    list.reduce((n, r) => n + r.count, 0)
  return new Map(
    [...Map.groupBy(rows, (r) => r.code)].map(([code, prints]) => {
      const inProduct = (r: { obtainedFrom: string[] }) =>
        r.obtainedFrom.some((name) => productSetCodes(name).includes(code))
      const hasProduct = prints.some(inProduct)
      const released = prints.filter(
        (r) => !r.own || (hasProduct ? inProduct(r) : !r.elsewhere),
      )
      return [code, { releasedCount: sum(released), allCount: sum(prints) }]
    }),
  )
}

export async function listSets(): Promise<SetResponse[]> {
  const [rows, counts] = await Promise.all([
    prisma.cardSet.findMany({ select: SET_SELECT, orderBy: { code: 'asc' } }),
    printCounts(),
  ])
  return rows.map((row) => toSetResponse(row, counts.get(row.code)))
}

export async function readSetCode(event: H3Event): Promise<string> {
  const { code } = await getValidatedRouterParams(
    event,
    z.object({ code: SetCodeSchema }).parse,
  )
  return code
}

export async function getSetOr404(event: H3Event): Promise<SetResponse> {
  const code = await readSetCode(event)
  const row = await prisma.cardSet.findUnique({
    where: { code },
    select: SET_SELECT,
  })
  if (!row) throw setNotFound(code)
  return describeSet(row)
}

export async function describeSet(
  row: Parameters<typeof toSetResponse>[0],
): Promise<SetResponse> {
  const counts = await printCounts(row.code)
  return toSetResponse(row, counts.get(row.code))
}

export function setNotFound(code: string): Error {
  return createError({ statusCode: 404, message: `Set ${code} not found` })
}
