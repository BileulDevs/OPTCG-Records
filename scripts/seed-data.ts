// Read an export of npm run export-all and load it into a database, replacing what it holds.
// Used by npm run seed and by the tests (test/fixtures/seed is an export of the test dataset).
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import type { PrismaClient } from '../server/generated/prisma/client.ts'
import {
  type CardInput,
  CardInputSchema,
  EventCodeSchema,
  SetCodeSchema,
} from '../shared/schemas/card.ts'
import {
  BanlistSchema,
  type RestrictionInput,
} from '../shared/schemas/restrictions.ts'
import { type ProductInput, ProductsSchema } from '../shared/schemas/product.ts'
import { type SleeveInput, SleevesSchema } from '../shared/schemas/sleeve.ts'
import { cardId, toCardData } from '../shared/card-data.ts'

/** The files of cards-data/ that are not a set of cards. */
const TABLE_FILES = [
  'sets.json',
  'events.json',
  'products.json',
  'banlist.json',
  'sleeves.json',
]
/** A restore runs as one transaction: on error the database keeps its data. */
const RESTORE_TIMEOUT_MS = 10 * 60_000
const CARD_BATCH = 1000

export const SetsSchema = z.array(
  z.object({
    code: SetCodeSchema,
    name: z.string().min(1).optional(),
    releasedAt: z.iso.date().optional(),
  }),
)

export const EventsSchema = z
  .array(
    z.object({
      code: EventCodeSchema,
      kind: z.enum(['TOURNAMENT', 'PRODUCT']).default('TOURNAMENT'),
      name: z.string().min(1),
      startDate: z.iso.date().optional(),
      endDate: z.iso.date().optional(),
      location: z.string().min(1).optional(),
      /** Its packs, as tabs on its page (see server/utils/event.ts). */
      packs: z
        .array(
          z.object({
            name: z.string().min(1),
            from: z.array(z.string().min(1)).min(1),
            image: EventCodeSchema.optional(),
            /** Its own dates, for a stage of the event (a season, an anniversary). */
            startDate: z.iso.date().optional(),
            endDate: z.iso.date().optional(),
            /** Release day of a pack that is a product (a box, a release event), or its month alone. */
            releasedAt: z
              .string()
              .regex(/^\d{4}-\d{2}(-\d{2})?$/, 'expected 2024-06-28 or 2024-06')
              .optional(),
          }),
        )
        .refine(
          (packs) => new Set(packs.map((p) => p.name)).size === packs.length,
          'each pack name once',
        )
        .default([]),
    }),
  )
  .refine(
    (events) =>
      events.every(
        (e) => !e.startDate || !e.endDate || e.startDate <= e.endDate,
      ),
    'an event ends on or after its start',
  )
  .refine(
    (events) => new Set(events.map((e) => e.code)).size === events.length,
    'each event code once',
  )

export interface SeedData {
  sets: z.infer<typeof SetsSchema>
  events: z.infer<typeof EventsSchema>
  cards: CardInput[]
  products: ProductInput[]
  banlist: RestrictionInput[]
  sleeves: SleeveInput[]
}

/** The export writes the database nulls; the schemas of the tables (not the cards) leave an unknown value out. */
export function dropNulls(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(dropNulls)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== null)
      .map(([k, v]) => [k, dropNulls(v)]),
  )
}

/** Exports made before 2026-12-17 give each card a `source`, since removed. */
function dropSource(cards: unknown): unknown {
  if (!Array.isArray(cards)) return cards
  return cards.map(({ source: _source, ...card }) => card)
}

async function readJson(file: string): Promise<unknown> {
  return JSON.parse(await readFile(file, 'utf8'))
}

/**
 * Every table of an export, validated: dir is the export folder (or its cards-data/). Fails on
 * the first invalid file, a duplicated print, or a card whose set or event the export lacks.
 */
export async function readExport(dir: string): Promise<SeedData> {
  const names = await readdir(dir)
  const dataDir = names.includes('cards-data') ? join(dir, 'cards-data') : dir
  const files = await readdir(dataDir)
  // Exports made before 2026-12-15 have no events.json: they load without events.
  for (const name of TABLE_FILES.filter((n) => n !== 'events.json')) {
    if (!files.includes(name)) throw new Error(`${name} missing in ${dataDir}`)
  }
  const table = async <T>(
    name: string,
    schema: z.ZodType<T>,
    clean: (v: unknown) => unknown = dropNulls,
  ): Promise<T> => {
    const parsed = schema.safeParse(clean(await readJson(join(dataDir, name))))
    if (!parsed.success) {
      throw new Error(`${name}: ${z.prettifyError(parsed.error)}`)
    }
    return parsed.data
  }
  const cards: CardInput[] = []
  for (const name of files.filter(
    (f) => f.endsWith('.json') && !TABLE_FILES.includes(f),
  )) {
    cards.push(...(await table(name, z.array(CardInputSchema), dropSource)))
  }
  const data: SeedData = {
    sets: await table('sets.json', SetsSchema),
    events: files.includes('events.json')
      ? await table('events.json', EventsSchema)
      : [],
    cards,
    products: await table('products.json', ProductsSchema),
    banlist: await table('banlist.json', BanlistSchema),
    sleeves: await table('sleeves.json', SleevesSchema),
  }
  checkLinks(data)
  return data
}

/** Each print once, and every set or event it names in the export. */
export function checkLinks(data: SeedData): void {
  const sets = new Set(data.sets.map((s) => s.code))
  const events = new Set(data.events.map((e) => e.code))
  const ids = new Set<string>()
  for (const card of data.cards) {
    const id = cardId(card)
    if (ids.has(id)) throw new Error(`${id} is in the export twice`)
    ids.add(id)
    if (!sets.has(card.set)) throw new Error(`${id}: unknown set ${card.set}`)
    const unknown = card.events.filter((code) => !events.has(code))
    if (unknown.length > 0) {
      throw new Error(`${id}: unknown events ${unknown.join(', ')}`)
    }
  }
  for (const p of data.products) {
    const unknown = p.sets.filter((code) => !sets.has(code))
    if (unknown.length > 0) {
      throw new Error(`product ${p.slug}: unknown sets ${unknown.join(', ')}`)
    }
  }
}

const day = (value: string | undefined) => (value ? new Date(value) : null)

/** Empty every table, then load the export into them, all or nothing. */
export async function restore(
  prisma: PrismaClient,
  data: SeedData,
): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(
        'TRUNCATE "Card", "CardSet", "Event", "Product", "Restriction", "Sleeve" RESTART IDENTITY CASCADE',
      )
      const setIds = new Map<string, number>()
      for (const s of data.sets) {
        const row = await tx.cardSet.create({
          data: {
            code: s.code,
            name: s.name ?? null,
            releasedAt: day(s.releasedAt),
          },
        })
        setIds.set(s.code, row.id)
      }
      const rows = data.cards.map((card) =>
        toCardData(card, setIds.get(card.set)!),
      )
      for (let i = 0; i < rows.length; i += CARD_BATCH) {
        await tx.card.createMany({ data: rows.slice(i, i + CARD_BATCH) })
      }
      for (const e of data.events) {
        const ids = data.cards
          .filter((card) => card.events.includes(e.code))
          .map((card) => ({ id: cardId(card) }))
        await tx.event.create({
          data: {
            code: e.code,
            kind: e.kind,
            name: e.name,
            startDate: day(e.startDate),
            endDate: day(e.endDate),
            location: e.location ?? null,
            packs: e.packs,
            cards: { connect: ids },
          },
        })
      }
      for (const p of data.products) {
        await tx.product.create({
          data: {
            slug: p.slug,
            name: p.name,
            kind: p.kind,
            releasedAt: day(p.releasedAt),
            price: p.price ?? null,
            contents: p.contents,
            sourceUrl: p.sourceUrl,
            sets: { connect: p.sets.map((code) => ({ code })) },
          },
        })
      }
      await tx.restriction.createMany({
        data: data.banlist.map((r) => ({
          kind: r.kind,
          cardCodes: r.cardCodes,
          maxCopies: r.maxCopies ?? null,
          effectiveFrom: new Date(r.effectiveFrom),
          liftedAt: day(r.liftedAt),
          sourceUrl: r.sourceUrl ?? null,
        })),
      })
      await tx.sleeve.createMany({
        data: data.sleeves.map((s) => ({
          slug: s.slug,
          name: s.name,
          character: s.character ?? null,
          releasedAt: day(s.releasedAt),
          obtainedFrom: s.obtainedFrom,
          sourceUrl: s.sourceUrl ?? null,
        })),
      })
    },
    { timeout: RESTORE_TIMEOUT_MS, maxWait: RESTORE_TIMEOUT_MS },
  )
}
