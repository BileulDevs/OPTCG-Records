import { blockRotation } from '#shared/block-rotation'
import type {
  RestrictionCard,
  RestrictionResponse,
  RotationResponse,
} from '#shared/schemas/restrictions'

const day = (date: Date) => date.toISOString().slice(0, 10)

/** Cards by number, from their base print; name and type null for a number not in the base. */
export async function describeCards(
  codes: string[],
): Promise<(code: string) => RestrictionCard> {
  const prints = await prisma.card.findMany({
    where: { code: { in: codes }, artVariant: null },
    select: { code: true, name: true, type: true, colors: true },
  })
  const byCode = new Map(prints.map((p) => [p.code, p]))
  return (code) =>
    byCode.get(code) ?? { code, name: null, type: null, colors: [] }
}

/**
 * Every restriction: those in force first, newest first, then the lifted ones, newest
 * first. Each card is described by its base print (a restriction applies to every print).
 */
export async function listRestrictions(): Promise<RestrictionResponse[]> {
  const rows = await prisma.restriction.findMany({
    orderBy: [{ effectiveFrom: 'desc' }, { id: 'asc' }],
  })
  const codes = [...new Set(rows.flatMap((r) => r.cardCodes))]
  const card = await describeCards(codes)

  return rows
    .toSorted(
      (a, b) => Number(a.liftedAt !== null) - Number(b.liftedAt !== null),
    )
    .map((row) => ({
      kind: row.kind,
      cards: row.cardCodes.map(card),
      maxCopies: row.maxCopies,
      effectiveFrom: day(row.effectiveFrom),
      liftedAt: row.liftedAt && day(row.liftedAt),
      sourceUrl: row.sourceUrl,
    }))
}

/** The block rotation today, computed from every print, its exempt cards described. */
export async function describeRotation(): Promise<RotationResponse> {
  const prints = await prisma.card.findMany({
    where: { block: { not: null } },
    select: { code: true, type: true, block: true, specialRarities: true },
  })
  const { exceptions, ...rotation } = blockRotation(prints, day(new Date()))
  const card = await describeCards(exceptions.map((e) => e.code))
  return {
    ...rotation,
    exceptions: exceptions.map(({ code, ...rest }) => ({
      ...card(code),
      ...rest,
    })),
  }
}
