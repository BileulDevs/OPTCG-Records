// Export everything the site serves: the database as JSON and a copy of the image folders.
// Usage: npm run export-all              (the database only)
//        npm run export-all -- --images  (and the images)
// Writes data/exported-data/<yyyymmdd>/ (-2, -3… for a second export the same day):
//   cards-data/<SET>.json  the cards of each set (CardInputSchema)
//   cards-data/sets.json, events.json, products.json, banlist.json, sleeves.json  the other
//   tables; npm run seed -- <export folder> loads them all back
//   images/cards, don, sets, products, sleeves  the image folders, as in data/images, with
//   --images only (about 2 GB)
// The image folders are those of the server (NUXT_IMAGES_DIR…, defaults in data/images).
import 'dotenv/config'
import { cp, mkdir, stat, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { PrismaClient } from '../server/generated/prisma/client.ts'
import { type CardInput, CardInputSchema } from '../shared/schemas/card.ts'
import { cardId } from '../shared/card-data.ts'

const ROOT = join(import.meta.dirname, '..')
const EXPORT_DIR = join(ROOT, 'data', 'exported-data')

/** Image folders by name in the export, from the same settings as nuxt.config.ts. */
export function imageFolders(
  env: NodeJS.ProcessEnv = process.env,
): Record<string, string> {
  const dir = (value: string | undefined, name: string) =>
    resolve(value || join('data', 'images', name))
  return {
    cards: dir(env.NUXT_IMAGES_DIR, 'cards'),
    don: dir(env.NUXT_DON_IMAGES_DIR, 'don'),
    sets: dir(env.NUXT_SET_IMAGES_DIR, 'sets'),
    events: dir(env.NUXT_EVENT_IMAGES_DIR, 'events'),
    products: dir(env.NUXT_PRODUCT_IMAGES_DIR, 'products'),
    sleeves: dir(env.NUXT_SLEEVE_IMAGES_DIR, 'sleeves'),
  }
}

/** Local date as yyyymmdd: 6 December 2026 → "20261206". */
export function formatDate(date = new Date()): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}${mm}${dd}`
}

/** A @db.Date column as "2026-12-06", as in the data files; null stays null. */
const day = (date: Date | null) => date?.toISOString().slice(0, 10) ?? null

/**
 * Card rows grouped by set code, each card in the seed format (without the database columns:
 * id, setId, searchName, releasedIn, dates; its events by code), sorted by print id.
 */
export function cardsBySet(
  rows: (Record<string, unknown> & {
    set: { code: string }
    events?: { code: string }[]
  })[],
): Map<string, CardInput[]> {
  const cards = rows.map((row) => {
    const {
      id: _id,
      set,
      setId: _setId,
      createdAt: _c,
      updatedAt: _u,
      searchName: _s,
      releasedIn: _r,
      events = [],
      ...fields
    } = row
    return CardInputSchema.parse({
      ...fields,
      set: set.code,
      events: events.map((e) => e.code).sort(),
    })
  })
  const byId = (a: CardInput, b: CardInput) =>
    cardId(a).localeCompare(cardId(b), 'en', { numeric: true })
  return new Map(
    [...Map.groupBy(cards, (card) => card.set)]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([set, list]) => [set, list.sort(byId)]),
  )
}

async function exists(path: string): Promise<boolean> {
  return stat(path).then(
    () => true,
    () => false,
  )
}

/** data/exported-data/20261206, then -2, -3… when that folder already exists. */
async function uniqueExportDir(): Promise<string> {
  const base = join(EXPORT_DIR, formatDate())
  let target = base
  for (let n = 2; await exists(target); n++) target = `${base}-${n}`
  return target
}

const writeJson = (dir: string, name: string, value: unknown) =>
  writeFile(join(dir, name), `${JSON.stringify(value, null, 2)}\n`)

/** Every table as JSON files in dir; returns the number of cards. */
export async function exportTables(
  prisma: PrismaClient,
  dir: string,
): Promise<number> {
  const [cards, sets, events, products, restrictions, sleeves] =
    await Promise.all([
      prisma.card.findMany({
        include: {
          set: { select: { code: true } },
          events: { select: { code: true } },
        },
      }),
      prisma.cardSet.findMany({ orderBy: { code: 'asc' } }),
      prisma.event.findMany({ orderBy: { code: 'asc' } }),
      prisma.product.findMany({
        include: { sets: { select: { code: true }, orderBy: { code: 'asc' } } },
        orderBy: { slug: 'asc' },
      }),
      prisma.restriction.findMany({
        orderBy: [{ effectiveFrom: 'asc' }, { id: 'asc' }],
      }),
      prisma.sleeve.findMany({ orderBy: { slug: 'asc' } }),
    ])
  for (const [set, list] of cardsBySet(cards)) {
    await writeJson(dir, `${set}.json`, list)
  }
  await writeJson(
    dir,
    'sets.json',
    sets.map((s) => ({
      code: s.code,
      name: s.name,
      releasedAt: day(s.releasedAt),
    })),
  )
  await writeJson(
    dir,
    'events.json',
    events.map(({ id: _i, createdAt: _c, updatedAt: _u, ...e }) => ({
      ...e,
      startDate: day(e.startDate),
      endDate: day(e.endDate),
    })),
  )
  await writeJson(
    dir,
    'products.json',
    products.map(({ id: _i, createdAt: _c, updatedAt: _u, ...p }) => ({
      ...p,
      releasedAt: day(p.releasedAt),
      sets: p.sets.map((s) => s.code),
    })),
  )
  await writeJson(
    dir,
    'banlist.json',
    restrictions.map(({ id: _i, createdAt: _c, ...r }) => ({
      ...r,
      effectiveFrom: day(r.effectiveFrom),
      liftedAt: day(r.liftedAt),
    })),
  )
  await writeJson(
    dir,
    'sleeves.json',
    sleeves.map(({ id: _i, createdAt: _c, updatedAt: _u, ...s }) => ({
      ...s,
      releasedAt: day(s.releasedAt),
    })),
  )
  return cards.length
}

/** Options of the command line: --images, nothing else (a typo must not export less). */
export function parseArgs(args: string[]): { images: boolean } {
  const unknown = args.filter((a) => a !== '--images')
  if (unknown.length > 0) {
    throw new Error(
      `Unknown option ${unknown.join(' ')}: only --images is accepted`,
    )
  }
  return { images: args.includes('--images') }
}

async function main(): Promise<void> {
  const { images } = parseArgs(process.argv.slice(2))
  const target = await uniqueExportDir()
  const dataDir = join(target, 'cards-data')
  await mkdir(dataDir, { recursive: true })
  const { prisma } = await import('../server/utils/prisma.ts')
  try {
    const count = await exportTables(prisma, dataDir)
    console.log(`${count} cards and the other tables written to ${dataDir}`)
  } finally {
    await prisma.$disconnect()
  }
  if (!images) console.log('Images not exported (add --images)')
  for (const [name, source] of Object.entries(images ? imageFolders() : {})) {
    if (!(await exists(source))) {
      console.log(`images/${name}: ${source} not found, skipped`)
      continue
    }
    await cp(source, join(target, 'images', name), { recursive: true })
    console.log(`images/${name} copied from ${source}`)
  }
  console.log(`Export created: ${target}`)
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(
      'Export failed:',
      error instanceof Error ? error.message : error,
    )
    process.exitCode = 1
  })
}
