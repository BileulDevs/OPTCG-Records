import type { Prisma } from '../generated/prisma/client.ts'
import type { CardListQuery, CardListResponse } from '#shared/schemas/card-list'
import { DEFAULT_SORT } from '#shared/card-values'
import { idPrefix } from '#shared/search'
import { familyRank } from '#shared/set-families'
import {
  type CardItem,
  CardInputSchema,
  LEADER_RARITIES,
  SPECIAL_RARITIES,
} from '#shared/schemas/card'
import { byRarity } from './sleeve-card.ts'

export const CARD_INCLUDE = {
  set: { select: { code: true } },
  events: { select: { code: true }, orderBy: { code: 'asc' } },
} satisfies Prisma.CardInclude

type CardRow = Prisma.CardGetPayload<{ include: typeof CARD_INCLUDE }>

/** Path of a print's image on the site. DON!! images keep their own folder. */
export function cardImage(id: string, language: string): string {
  const lang = language.toLowerCase()
  return id.includes('-DON')
    ? `/images/don/${lang}/${id}`
    : `/images/cards/${lang}/${id}.webp`
}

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
    releasedAt,
    ...fields
  } = row
  // Parsed with the shared schema so the response always has the documented shape.
  const { sourceUrl, sourceImageUrl, ...card } = CardInputSchema.parse({
    ...fields,
    set: set.code,
    events: events.map((e) => e.code),
  })
  return {
    id,
    ...card,
    releasedAt,
    image: cardImage(id, card.language),
    sourceUrl,
    sourceImageUrl,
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
  // A set alone is the set of the card number; with includeReleased, what came out in it.
  const set =
    query.set &&
    (query.includeReleased
      ? await releasedWhere(query.set)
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
  const character = query.character && {
    code: { in: await ofCharacters(query.character, 'codes') },
  }
  return {
    AND: [
      set,
      timing,
      rarity,
      search || undefined,
      leaderColors || undefined,
      ...traits,
      character,
      query.suggestedFor ? await suggestedWhere(query.suggestedFor) : undefined,
    ].filter((c) => c !== undefined),
    id: query.id && { in: query.id },
    type: query.type && { in: query.type },
    colors: query.color && !leaderColors ? { hasSome: query.color } : undefined,
    attributes: query.attribute && { hasEvery: query.attribute },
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
  obtainedFrom: () =>
    prisma.$queryRaw<{ value: string }[]>`
      SELECT DISTINCT unnest("obtainedFrom") AS value FROM "Card"`,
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
 * Sort of the list, then by id so pages stay stable; cards without the value go last. Of the
 * cards of a same day, OP01 comes before ST01; a month alone ("2023-02") comes before its days.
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
          ? { releasedAt: { sort: order, nulls: 'last' } }
          : sort === 'added'
            ? { createdAt: order }
            : { [sort]: order }
  return sort === 'id' ? [first] : [first, { id: 'asc' }]
}

type Release = Pick<CardRow, 'releasedAt' | 'set'>

/** Sorts prints, the latest first; of a same day, OP comes before ST, then ST-38 before ST-37. */
const byLatest = (a: Release, b: Release): number =>
  (b.releasedAt ?? '').localeCompare(a.releasedAt ?? '') ||
  familyRank(a.set.code) - familyRank(b.set.code) ||
  b.set.code.localeCompare(a.set.code)

/** The prints matching `where` in the order of the query: `take` of them from `skip`, and the total. */
async function sliceOf(
  tx: Prisma.TransactionClient,
  where: Prisma.CardWhereInput,
  query: CardListQuery,
  skip: number,
  take: number,
): Promise<{ rows: CardRow[]; total: number }> {
  const include = CARD_INCLUDE
  const { sort, order } = query
  const isLatestFirst = sort === 'release' && order === 'desc'
  if (sort !== 'rarity' && !isLatestFirst) {
    const orderBy = cardOrderBy(query)
    return {
      rows: await tx.card.findMany({ where, include, orderBy, skip, take }),
      total: await tx.card.count({ where }),
    }
  }
  // The database cannot order the rarities, nor the sets of a same day: every match is ranked
  // here, then the slice read.
  const prints = await tx.card.findMany({
    where,
    select: {
      id: true,
      artVariant: true,
      rarity: true,
      specialRarities: true,
      language: true,
      releasedAt: true,
      set: include.set,
    },
    orderBy: { id: 'asc' },
  })
  const ids = prints
    .sort((a, b) => {
      if (isLatestFirst) return byLatest(a, b)
      return order === 'desc' ? byRarity(a, b) : byRarity(b, a)
    })
    .slice(skip, skip + take)
    .map(({ id }) => id)
  const rows = await tx.card.findMany({ where: { id: { in: ids } }, include })
  return {
    rows: ids.map((id) => rows.find((row) => row.id === id)!),
    total: prints.length,
  }
}

/**
 * One page of the prints matching the query, and `extra` when given. `groups` lists them in
 * several parts end to end, each sorted alike: the parts must cover every print, once.
 */
export async function listCards(
  query: CardListQuery,
  extra: Prisma.CardWhereInput = {},
  groups: Prisma.CardWhereInput[] = [{}],
): Promise<CardListResponse> {
  const base = await cardWhere(query)
  const set = { code: query.firstSet }
  const parts = query.firstSet ? [{ set }, { NOT: { set } }] : groups
  const { rows, total } = await prisma.$transaction(async (tx) => {
    const rows: CardRow[] = []
    let total = 0
    for (const part of parts) {
      const where = { AND: [base, extra, part] }
      const skip = Math.max((query.page - 1) * query.limit - total, 0)
      const take = query.limit - rows.length
      const slice = await sliceOf(tx, where, query, skip, take)
      rows.push(...slice.rows)
      total += slice.total
    }
    return { rows, total }
  })
  return {
    data: rows.map(toCardItem),
    meta: { page: query.page, limit: query.limit, total },
  }
}

/**
 * The prints of one set. The default sort is close to Bandai's card list: by number, the SP
 * last. Bandai mixes the other numbers in; here they follow the set's own cards. Those of P,
 * TR and WT100, which are no product, did not come out together: they are sorted by date.
 */
export function listSetCards(
  query: CardListQuery,
  code: string,
  extra?: Prisma.CardWhereInput,
): Promise<CardListResponse> {
  const isProduct = code.includes('-')
  if (query.sort !== DEFAULT_SORT || query.firstSet || !isProduct)
    return listCards(query, extra)
  const own = { set: { code } }
  const sp = { specialRarities: { has: 'SP' } }
  return listCards({ ...query, sort: 'id' }, extra, [
    { AND: [own, { NOT: sp }] },
    { NOT: { OR: [own, sp] } },
    sp,
  ])
}
