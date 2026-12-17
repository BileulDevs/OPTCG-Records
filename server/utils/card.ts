import type { Prisma } from '../generated/prisma/client.ts'
import type { CardListQuery, CardListResponse } from '#shared/schemas/card-list'
import { idPrefix } from '#shared/search'
import {
  type CardItem,
  CardInputSchema,
  LEADER_RARITIES,
  SPECIAL_RARITIES,
} from '#shared/schemas/card'

export const CARD_INCLUDE = {
  set: { select: { code: true } },
  events: { select: { code: true }, orderBy: { code: 'asc' } },
} satisfies Prisma.CardInclude

type CardRow = Prisma.CardGetPayload<{ include: typeof CARD_INCLUDE }>

export function toCardItem(row: CardRow): CardItem {
  const {
    id,
    set,
    events,
    setId: _setId,
    createdAt: _c,
    updatedAt: _u,
    searchName: _s,
    releasedIn: _r,
    ...fields
  } = row
  // Parsed with the shared schema so the response always has the documented shape.
  return {
    id,
    ...CardInputSchema.parse({
      ...fields,
      set: set.code,
      events: events.map((e) => e.code),
    }),
  }
}

/**
 * The rarity filter. Ordinary rarities are an OR (a print has one). The special ones (SP, TR,
 * MANGA) are an AND, with each other and with the others: SR + SP gives the SP prints of SR cards.
 */
function rarityWhere(rarities: string[]): Prisma.CardWhereInput {
  const isSpecial = (r: string) =>
    (SPECIAL_RARITIES as readonly string[]).includes(r)
  const specials = rarities.filter(isSpecial)
  const ordinary = rarities.filter((r) => !isSpecial(r))
  return {
    rarity: ordinary.length ? { in: ordinary } : undefined,
    specialRarities: specials.length ? { hasEvery: specials } : undefined,
  }
}

export async function cardWhere(
  query: CardListQuery,
): Promise<Prisma.CardWhereInput> {
  const range = (min?: number, max?: number) =>
    min === undefined && max === undefined ? undefined : { gte: min, lte: max }
  // A set alone is the set of the card number; with includeReleased, what came out in it:
  // its numbers not released in another set, plus the prints of other numbers released in it.
  const set =
    query.set &&
    (query.includeReleased
      ? {
          OR: [
            { set: { code: { in: query.set } }, releasedIn: { isEmpty: true } },
            { releasedIn: { hasSome: query.set } },
          ],
        }
      : { set: { code: { in: query.set } } })
  // Any of the timings. The [Trigger] of a card is its own column, not an effect.
  const timing = query.timing && {
    OR: query.timing.flatMap((timing) => [
      { effects: { array_contains: [{ timing }] } },
      ...(timing === 'trigger' ? [{ trigger: { not: null } }] : []),
    ]),
  }
  // Colors are an OR (a card has one color), except for Leaders, the only cards with
  // several: once the Leader type (or a Leader rarity) is picked, a Leader must have every
  // color asked for, so type=Leader,Character&color=Red,Green gives the red and green
  // Leaders and the red or green Characters. Leaders are told by their type, since some
  // have another rarity (promos).
  const leaderColors = query.color &&
    (query.type?.includes('Leader') ||
      query.rarity?.some((r) =>
        (LEADER_RARITIES as readonly string[]).includes(r),
      )) && {
      OR: [
        { type: 'Leader' as const, colors: { hasEvery: query.color } },
        { type: { not: 'Leader' as const }, colors: { hasSome: query.color } },
      ],
    }
  const rarity = query.rarity && rarityWhere(query.rarity)
  // The name, or the start of the id when the search looks like one ("OP01-006", "op01").
  const prefix = query.q && idPrefix(query.q)
  const search = query.q && {
    OR: [
      { searchName: { contains: query.q } },
      ...(prefix ? [{ id: { startsWith: prefix } }] : []),
    ],
  }
  // Every trait asked for, each matched loosely: "wano" and "straw hat" means cards with a
  // trait containing "wano" and one containing "straw hat" (or with either: traitMatch=any).
  const groups = query.trait ? await canonicalGroups('traits', query.trait) : []
  const traits = (
    query.traitMatch === 'any' && groups.length ? [groups.flat()] : groups
  ).map((group) => ({ traits: { hasSome: group } }))
  return {
    AND: [
      set,
      timing,
      rarity,
      search || undefined,
      leaderColors || undefined,
      ...traits,
    ].filter((c) => c !== undefined),
    id: query.id && { in: query.id },
    type: query.type && { in: query.type },
    colors: query.color && !leaderColors ? { hasSome: query.color } : undefined,
    attribute: query.attribute && { hasEvery: query.attribute },
    keywords: query.keyword && { hasSome: query.keyword },
    events: query.event && { some: { code: { in: query.event } } },
    artists: query.artist && {
      hasSome: (await canonicalGroups('artists', query.artist)).flat(),
    },
    cost: range(query.costMin, query.costMax),
    power: range(query.powerMin, query.powerMax),
    artVariant:
      query.variant === undefined
        ? undefined
        : query.variant === 'none'
          ? null
          : query.variant,
  }
}

/** Every distinct value of a text-array column, one query per column (no raw identifier). */
const DISTINCT_VALUES = {
  traits: () =>
    prisma.$queryRaw<{ value: string }[]>`
      SELECT DISTINCT unnest(traits) AS value FROM "Card"`,
  artists: () =>
    prisma.$queryRaw<{ value: string }[]>`
      SELECT DISTINCT unnest(artists) AS value FROM "Card"`,
}

export type SuggestedColumn = keyof typeof DISTINCT_VALUES

/** Every value of a text-array column, sorted as a reader expects ("a" before "B"). */
export async function distinctValues(
  column: SuggestedColumn,
): Promise<string[]> {
  const rows = await DISTINCT_VALUES[column]()
  return rows
    .map((r) => r.value)
    .sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }))
}

/**
 * For each input, the stored values of a text-array column it names, ignoring case: the
 * value equal to it when there is one (picked from the suggestions), else every value
 * containing it ("wano" → "Land of Wano", "oda" → "Eiichiro Oda"). Prisma array filters
 * are exact and case-sensitive. One query, whatever the number of inputs.
 */
async function canonicalGroups(
  column: SuggestedColumn,
  inputs: string[],
): Promise<string[][]> {
  const rows = await DISTINCT_VALUES[column]()
  const values = rows.map((r) => r.value)
  return inputs.map((input) => {
    const wanted = input.toLowerCase()
    // A known value, as picked from the suggestions, means that value only: "Navy" is not
    // "Former Navy", "Tanaka" not "Shinnosuke Tanaka".
    const exact = values.filter((v) => v.toLowerCase() === wanted)
    if (exact.length > 0) return exact
    const found = values.filter((v) => v.toLowerCase().includes(wanted))
    // No known value: keep the input so the condition matches nothing.
    return found.length > 0 ? found : [input]
  })
}

/**
 * Sort of the list, then by id so pages stay stable; cards without the value go last.
 * "release" orders by the release date of the set (promos, undated, last), then by id:
 * OP-01 and its starter decks of the same day come first, OP01 before ST01.
 */
export function cardOrderBy(
  query: CardListQuery,
): Prisma.CardOrderByWithRelationInput[] {
  const { sort, order } = query
  const first: Prisma.CardOrderByWithRelationInput =
    sort === 'cost' || sort === 'power'
      ? { [sort]: { sort: order, nulls: 'last' } }
      : sort === 'set'
        ? { set: { code: order } }
        : sort === 'release'
          ? { set: { releasedAt: { sort: order, nulls: 'last' } } }
          : { [sort]: order }
  return sort === 'id' ? [first] : [first, { id: 'asc' }]
}

export async function listCards(
  query: CardListQuery,
  extra?: Prisma.CardWhereInput,
): Promise<CardListResponse> {
  const base = await cardWhere(query)
  const where = extra ? { AND: [base, extra] } : base
  const find = (
    tx: Prisma.TransactionClient,
    part: Prisma.CardWhereInput,
    skip: number,
    take: number,
  ) =>
    tx.card.findMany({
      where: part,
      include: CARD_INCLUDE,
      orderBy: cardOrderBy(query),
      skip,
      take,
    })
  const skip = (query.page - 1) * query.limit
  const { rows, total } = await prisma.$transaction(async (tx) => {
    const total = await tx.card.count({ where })
    if (!query.firstSet)
      return { rows: await find(tx, where, skip, query.limit), total }
    // Two lists end to end: the cards of the set, then the others.
    const set = { code: query.firstSet }
    const inSet = { AND: [where, { set }] }
    const others = { AND: [where, { NOT: { set } }] }
    const setTotal = await tx.card.count({ where: inSet })
    const start = await find(tx, inSet, skip, query.limit)
    const rest = await find(
      tx,
      others,
      Math.max(skip - setTotal, 0),
      query.limit - start.length,
    )
    return { rows: [...start, ...rest], total }
  })
  return {
    data: rows.map(toCardItem),
    meta: { page: query.page, limit: query.limit, total },
  }
}
