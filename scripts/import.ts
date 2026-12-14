// Import the normalized cards (data/normalized/*.json) into the database.
// Usage: npm run import (PostgreSQL running, DATABASE_URL set; see .env.example)
// Idempotent: each print is upserted by its official id, so a second run changes nothing.
// A MANUAL card in the database is never overwritten by a SCRAPED one; no card is deleted.
import 'dotenv/config'
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { z } from 'zod'
import type { PrismaClient } from '../server/generated/prisma/client.ts'
import { CardInputSchema, SetCodeSchema } from '../shared/schemas/card.ts'
import { type CardData, cardId, toCardData } from '../shared/card-data.ts'
import {
  findDiscrepancies,
  formatReport,
  GAME_FIELDS,
  type ImportReport,
} from './import-report.ts'
import { parseSeries, type Series } from './scrape.ts'
import { EVENTS_FILE, type EventInput, readEvents } from './events.ts'

const ROOT = join(import.meta.dirname, '..')
const REPORTS_DIR = join(ROOT, 'data', 'reports')
const SET_TIMEOUT_MS = 60_000
/** Names of the sets the official series list lacks (EB-06 until the list publishes it); full names give the kind shown on the sets page. */
const OWN_SET_NAMES: Record<string, string> = {
  TR: 'Trophy Cards',
  WT100: 'ONE PIECE WORLD TOP 100',
  'EB-06': 'EXTRA BOOSTER -EAST BLUE- [EB-06]',
}

/** Where importCards reads its input: data/ for the real import, test/fixtures/ in tests. */
export interface ImportPaths {
  normalizedDir: string
  rejectsDir: string
  correctionsFile: string
  /** Cached home page of the official list, for set names; optional. */
  seriesIndex?: string
  /** English release date of each set (data/set-releases.json); optional. */
  releasesFile?: string
  /** The events the cards are tagged with (data/events.json); optional. */
  eventsFile?: string
}

const DATA_PATHS: ImportPaths = {
  normalizedDir: join(ROOT, 'data', 'normalized'),
  rejectsDir: join(ROOT, 'data', 'rejects'),
  correctionsFile: join(ROOT, 'data', 'corrections.json'),
  seriesIndex: join(ROOT, 'data', 'raw', 'scraped', 'index.html'),
  releasesFile: join(ROOT, 'data', 'set-releases.json'),
  eventsFile: EVENTS_FILE,
}

/** data/set-releases.json: set code → English release date, read from the official site. */
export const SetReleasesSchema = z.record(SetCodeSchema, z.iso.date())

/** Release date of each set code; empty without the file. */
export async function readSetReleases(
  file: string | undefined,
): Promise<Map<string, Date>> {
  if (!file || !existsSync(file)) return new Map()
  const releases = SetReleasesSchema.parse(
    JSON.parse(await readFile(file, 'utf8')),
  )
  return new Map(
    Object.entries(releases).map(([code, date]) => [code, new Date(date)]),
  )
}

export type Action = 'create' | 'update' | 'unchanged' | 'keepManual'

export { type CardData, cardId, toCardData }

/** What the import does with a card, given the row already in the database (if any). */
export function decideAction(
  existing: Record<string, unknown> | undefined,
  data: CardData,
): Action {
  if (!existing) return 'create'
  if (existing.source === 'MANUAL' && data.source === 'SCRAPED')
    return 'keepManual'
  // Deep equality ignoring key order: PostgreSQL jsonb reorders the keys of `effects`.
  const changed = (Object.keys(data) as (keyof CardData)[]).some(
    (key) => !isDeepStrictEqual(existing[key], data[key]),
  )
  return changed ? 'update' : 'unchanged'
}

/**
 * Product name of each set, from the series select of the official list: the series that
 * holds only this set, else the first one holding it; promos are the "Promotion card" series.
 */
export function setNames(series: Series[]): Map<string, string> {
  const names = new Map<string, string>()
  for (const s of series) {
    if (s.codes.length === 1) names.set(s.codes[0]!, s.label)
    if (/^promotion card$/i.test(s.label)) names.set('P', s.label)
  }
  for (const s of series) {
    for (const code of s.codes) if (!names.has(code)) names.set(code, s.label)
  }
  return names
}

/**
 * Write the events of the file, then link each to the prints tagged with its code: the links
 * follow the files, so a tag removed there is removed here. An event no longer in the file is
 * kept with its links, as no import deletes; a tag of an event the file lacks is an error.
 */
export async function linkEvents(
  prisma: PrismaClient,
  events: EventInput[],
  tagged: Map<string, string[]>,
): Promise<void> {
  const known = new Set(events.map((e) => e.code))
  const unknown = [...new Set([...tagged.values()].flat())].filter(
    (code) => !known.has(code),
  )
  if (unknown.length > 0) {
    throw new Error(
      `Unknown events ${unknown.join(', ')}: add them to data/events.json`,
    )
  }
  await prisma.$transaction(
    async (tx) => {
      for (const {
        code,
        name,
        startDate,
        endDate,
        location,
        packs,
      } of events) {
        const fields = {
          name,
          startDate: startDate ? new Date(startDate) : null,
          endDate: endDate ? new Date(endDate) : null,
          location: location ?? null,
          packs: packs ?? [],
        }
        const ids = [...tagged]
          .filter(([, codes]) => codes.includes(code))
          .map(([id]) => ({ id }))
        await tx.event.upsert({
          where: { code },
          create: { code, ...fields, cards: { connect: ids } },
          update: { ...fields, cards: { set: ids } },
        })
      }
    },
    { timeout: SET_TIMEOUT_MS },
  )
}

/** Import every normalized set into the database, then report on what it now holds. */
export async function importCards(
  prisma: PrismaClient,
  paths: ImportPaths,
  log: (line: string) => void = () => {},
): Promise<ImportReport> {
  const files = (await readdir(paths.normalizedDir).catch(() => []))
    .filter((f) => f.endsWith('.json'))
    .sort()
  if (files.length === 0) {
    throw new Error(
      `No normalized set in ${paths.normalizedDir}: run npm run normalize first`,
    )
  }
  const names =
    paths.seriesIndex && existsSync(paths.seriesIndex)
      ? setNames(parseSeries(await readFile(paths.seriesIndex, 'utf8')))
      : new Map<string, string>()
  const releases = await readSetReleases(paths.releasesFile)

  const totals: Record<Action, number> = {
    create: 0,
    update: 0,
    unchanged: 0,
    keepManual: 0,
  }
  /** Event codes of each print, by id, linked once every card is in. */
  const tagged = new Map<string, string[]>()
  for (const file of files) {
    // Never write without the schema, even for files the normalization produced.
    const cards = z
      .array(CardInputSchema)
      .parse(
        JSON.parse(await readFile(join(paths.normalizedDir, file), 'utf8')),
      )
    const setCode = file.replace(/\.json$/, '')
    for (const card of cards) tagged.set(cardId(card), card.events)

    // One transaction per set: a set is imported entirely or not at all.
    const counts = await prisma.$transaction(
      async (tx) => {
        // The trophy cards and the ONE PIECE WORLD TOP 100 Leaders are no series of the list.
        const name = names.get(setCode) ?? OWN_SET_NAMES[setCode] ?? null
        const releasedAt = releases.get(setCode) ?? null
        const set = await tx.cardSet.upsert({
          where: { code: setCode },
          create: { code: setCode, name, releasedAt },
          // Keep a name or date set by an admin when the files give none.
          update: { ...(name && { name }), ...(releasedAt && { releasedAt }) },
        })
        const rows = cards.map((card) => toCardData(card, set.id))
        const existing = new Map(
          (
            await tx.card.findMany({
              where: { id: { in: rows.map((r) => r.id) } },
            })
          ).map((row) => [row.id, row as Record<string, unknown>]),
        )
        const setCounts: Record<Action, number> = {
          create: 0,
          update: 0,
          unchanged: 0,
          keepManual: 0,
        }
        const toCreate: CardData[] = []
        for (const row of rows) {
          const action = decideAction(existing.get(row.id), row)
          setCounts[action]++
          if (action === 'create') toCreate.push(row)
          if (action === 'update')
            await tx.card.update({ where: { id: row.id }, data: row })
        }
        if (toCreate.length > 0) await tx.card.createMany({ data: toCreate })
        return setCounts
      },
      { timeout: SET_TIMEOUT_MS },
    )

    for (const action of Object.keys(totals) as Action[])
      totals[action] += counts[action]
    // Only sets where something happened, to keep the console readable.
    if (counts.unchanged < cards.length) {
      log(
        `${setCode.padEnd(7)} ${counts.create} created, ${counts.update} updated, ${counts.unchanged} unchanged, ${counts.keepManual} kept MANUAL`,
      )
    }
  }

  const events = paths.eventsFile ? await readEvents(paths.eventsFile) : []
  await linkEvents(prisma, events, tagged)

  // Report on what the database now holds, MANUAL edits included.
  const reasons = new Map(
    (
      await readJsonArray<{
        code: string
        artVariant: string | null
        reason: string
      }>(paths.correctionsFile)
    ).map((c) => [cardId(c), c.reason]),
  )
  const manual = await prisma.card.findMany({
    where: { source: 'MANUAL' },
    select: { id: true, name: true },
    orderBy: { id: 'asc' },
  })
  const prints = await prisma.card.findMany({
    select: {
      id: true,
      code: true,
      artVariant: true,
      ...Object.fromEntries(GAME_FIELDS.map((field) => [field, true])),
    },
  })
  return {
    finishedAt: new Date().toISOString(),
    counts: { ...totals, rejected: await countRejects(paths.rejectsDir) },
    manualCards: manual.map((m) => ({
      ...m,
      reason: reasons.get(m.id) ?? null,
    })),
    discrepancies: findDiscrepancies(
      prints as Parameters<typeof findDiscrepancies>[0],
    ),
  }
}

async function main(): Promise<void> {
  // Imported here so a missing DATABASE_URL is reported only when the import really runs.
  const { prisma } = await import('../server/utils/prisma.ts')
  try {
    const report = await importCards(prisma, DATA_PATHS, console.log)
    await mkdir(REPORTS_DIR, { recursive: true })
    const file = join(
      REPORTS_DIR,
      `import-${report.finishedAt.replace(/[:.]/g, '-')}.json`,
    )
    await writeFile(file, `${JSON.stringify(report, null, 2)}\n`)
    console.log(`\n${formatReport(report, file)}`)
  } finally {
    await prisma.$disconnect()
  }
}

async function readJsonArray<T>(file: string): Promise<T[]> {
  return existsSync(file)
    ? (JSON.parse(await readFile(file, 'utf8')) as T[])
    : []
}

/** Cards set aside by the last normalization (<rejectsDir>/<set>.json). */
async function countRejects(rejectsDir: string): Promise<number> {
  const files = (await readdir(rejectsDir).catch(() => [])).filter((f) =>
    f.endsWith('.json'),
  )
  let count = 0
  for (const file of files)
    count += (await readJsonArray(join(rejectsDir, file))).length
  return count
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
