// Normalize the parsed cards (data/parsed/*.json), apply the manual corrections
// (data/corrections.json) and validate each card with CardInputSchema, then add the
// illustrators kept by hand (data/artists.json): the official list does not give them.
// Valid cards go to data/normalized/<set>.json, invalid ones to data/rejects/<set>.json
// with the detailed Zod issues. The variants are then renumbered (scripts/renumber.ts).
// Usage: npm run normalize
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { cardId } from '../shared/card-data.ts'
import {
  type CardInput,
  CardInputSchema,
  PRINT_ID,
  SPECIAL_RARITIES,
} from '../shared/schemas/card.ts'
import { addDonCards, validateDonCards } from './don-cards.ts'
import { extraCards } from './extra-cards.ts'
import { extraPrints, foreignPrints } from './foreign-prints.ts'
import { readEvents } from './events.ts'
import { renumberPrints } from './renumber.ts'

const ROOT = join(import.meta.dirname, '..')
const PARSED_DIR = join(ROOT, 'data', 'parsed')
const NORMALIZED_DIR = join(ROOT, 'data', 'normalized')
const REJECTS_DIR = join(ROOT, 'data', 'rejects')
const CORRECTIONS_FILE = join(ROOT, 'data', 'corrections.json')
const DON_CARDS_FILE = join(ROOT, 'data', 'don-cards.json')
const TROPHY_CARDS_FILE = join(ROOT, 'data', 'trophy-cards.json')
const FOREIGN_PRINTS_FILE = join(ROOT, 'data', 'foreign-prints.json')
const EXTRA_PRINTS_FILE = join(ROOT, 'data', 'extra-prints.json')
const EXTRA_CARDS_FILE = join(ROOT, 'data', 'extra-cards.json')
const ARTISTS_FILE = join(ROOT, 'data', 'artists.json')

export interface Reject {
  card: unknown
  issues: { path: string; message: string }[]
}

type Raw = Record<string, unknown>

const CARD_FIELDS = Object.keys(CardInputSchema.shape)

/** A fix for an error of the official card list, applied to one print. */
export const CorrectionSchema = z.strictObject({
  code: z.string(),
  artVariant: z.string().nullable(),
  fields: z
    .record(z.string(), z.unknown())
    .refine((fields) => Object.keys(fields).length > 0, 'nothing to correct')
    .refine(
      (fields) => Object.keys(fields).every((key) => CARD_FIELDS.includes(key)),
      'unknown card field',
    ),
  reason: z.string().trim().min(1),
})
export type Correction = z.infer<typeof CorrectionSchema>

const printKey = (code: unknown, artVariant: unknown): string =>
  `${String(code)}_${String(artVariant ?? '')}`

/**
 * Apply each correction to the print it targets; a corrected card becomes MANUAL.
 * Returns the corrections that matched no card, so a typo never goes unnoticed.
 */
export function applyCorrections(
  cards: Raw[],
  corrections: Correction[],
): { cards: Raw[]; unmatched: Correction[] } {
  const byPrint = new Map(
    corrections.map((c) => [printKey(c.code, c.artVariant), c]),
  )
  const matched = new Set<Correction>()
  const corrected = cards.map((card) => {
    const correction = byPrint.get(printKey(card.code, card.artVariant))
    if (!correction) return card
    matched.add(correction)
    return { ...card, ...correction.fields, source: 'MANUAL' }
  })
  return {
    cards: corrected,
    unmatched: corrections.filter((c) => !matched.has(c)),
  }
}

/** Rarities the official list gives a print instead of the rarity of its card. */
const LISTED_SPECIALS: Record<string, (typeof SPECIAL_RARITIES)[number]> = {
  'SP CARD': 'SP',
  TR: 'TR',
}

/**
 * The official list gives an SP or TR print the rarity SP CARD or TR: move it to
 * specialRarities (after any set by a correction, such as MANGA) and give the print the
 * rarity of its card, on its base print. Takes every card of every set: a reprint may sit
 * in another set than its base. Without a base print the rarity stays, for the schema to reject.
 */
export function splitSpecialRarities(cards: Raw[]): Raw[] {
  const base = new Map(
    cards.filter((c) => c.artVariant == null).map((c) => [c.code, c.rarity]),
  )
  return cards.map((card) => {
    const special = LISTED_SPECIALS[String(card.rarity).trim().toUpperCase()]
    if (!special) return card
    const specials = [
      ...(Array.isArray(card.specialRarities) ? card.specialRarities : []),
      special,
    ]
    return {
      ...card,
      rarity: base.get(card.code) ?? card.rarity,
      specialRarities: SPECIAL_RARITIES.filter((r) => specials.includes(r)),
    }
  })
}

/** Illustrators of each print, by print id: { "OP01-001_p1": ["Name", "Other name"] }. */
export const ArtistsSchema = z.record(
  z
    .string()
    .regex(PRINT_ID, 'expected a print id like OP01-001 or OP01-001_p1'),
  z.array(z.string().trim().min(1)).min(1),
)
export type Artists = z.infer<typeof ArtistsSchema>

/**
 * Give each card the illustrators data/artists.json lists for its print id; a card it
 * does not list keeps none. Returns the ids it used: the caller reports the others, so a
 * typo never goes unnoticed. The card stays SCRAPED: its official data is not corrected.
 */
export function applyArtists(
  cards: CardInput[],
  artists: Artists,
): { cards: CardInput[]; matched: Set<string> } {
  const matched = new Set<string>()
  const withArtists = cards.map((card) => {
    const id = cardId(card)
    const names = artists[id]
    if (!names) return card
    matched.add(id)
    return { ...card, artists: names }
  })
  return { cards: withArtists, matched }
}

/** "red" / "RED" -> "Red", "rush: character" -> "Rush: Character" */
export function titleCase(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(
      /(^|[\s:/-])(\p{L})/gu,
      (_, sep: string, ch: string) => sep + ch.toUpperCase(),
    )
}

/** Trimmed text; empty or "-" becomes null. Non-strings are left for the schema to reject. */
export function cleanText(value: unknown): unknown {
  if (typeof value !== 'string') return value
  const text = value.trim()
  return text === '' || text === '-' ? null : text
}

/** "5000", " 5000 " -> 5000; "-" or "" -> null. Anything else is left for the schema to reject. */
export function cleanNumber(value: unknown): unknown {
  if (typeof value !== 'string') return value
  const text = value.trim()
  if (text === '' || text === '-') return null
  return /^\d+$/.test(text) ? Number(text) : value
}

/** Accepts a list or a "/"-separated string; trims, drops empty items and duplicates. */
export function cleanList(
  value: unknown,
  format: (item: string) => string = (s) => s.trim(),
): unknown {
  const items = typeof value === 'string' ? value.split('/') : value
  if (!Array.isArray(items)) return value
  const cleaned = items.map((item) =>
    typeof item === 'string' ? format(item) : item,
  )
  return [...new Set(cleaned.filter((item) => item !== '' && item !== '-'))]
}

/** Bring a parsed card to the CardInputSchema format, without validating it. */
export function normalizeCard(card: Raw): Raw {
  const type = typeof card.type === 'string' ? titleCase(card.type) : card.type
  const cost = cleanNumber(card.cost)
  return {
    ...card,
    code:
      typeof card.code === 'string'
        ? card.code.trim().toUpperCase()
        : card.code,
    name: cleanText(card.name),
    type,
    rarity:
      typeof card.rarity === 'string'
        ? card.rarity.trim().toUpperCase()
        : card.rarity,
    colors: cleanList(card.colors, titleCase),
    // The official list prints "-" for 0-cost Events (e.g. OP02-068 Gum-Gum Rain).
    cost: type === 'Event' && cost === null ? 0 : cost,
    life: cleanNumber(card.life),
    power: cleanNumber(card.power),
    counter: cleanNumber(card.counter),
    attribute: cleanList(card.attribute, titleCase),
    traits: cleanList(card.traits),
    keywords: cleanList(card.keywords, titleCase),
    trigger: cleanText(card.trigger),
    effectText: cleanText(card.effectText),
    block: cleanText(card.block),
    obtainedFrom: cleanList(card.obtainedFrom),
    source: card.source ?? 'SCRAPED',
  }
}

/** Normalize then validate every card: valid ones are typed, invalid ones keep their issues. */
export function normalizeCards(cards: Raw[]): {
  valid: CardInput[]
  rejects: Reject[]
} {
  const valid: CardInput[] = []
  const rejects: Reject[] = []
  for (const card of cards) {
    const normalized = normalizeCard(card)
    const result = CardInputSchema.safeParse(normalized)
    if (result.success) valid.push(result.data)
    else {
      rejects.push({
        card: normalized,
        issues: result.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      })
    }
  }
  return { valid, rejects }
}

/** One line per print tagged with an event code that data/events.json lacks. */
export function unknownEvents(
  cards: Pick<CardInput, 'code' | 'artVariant' | 'events'>[],
  known: Set<string>,
): string[] {
  return cards.flatMap((card) =>
    card.events
      .filter((code) => !known.has(code))
      .map((code) => `${cardId(card)}: unknown event ${code}`),
  )
}

async function writeJson(
  dir: string,
  file: string,
  data: unknown,
): Promise<void> {
  await writeFile(join(dir, file), `${JSON.stringify(data, null, 2)}\n`)
}

async function main(): Promise<void> {
  const files = (await readdir(PARSED_DIR).catch(() => []))
    .filter((f) => f.endsWith('.json') && f !== 'parse-log.json')
    .sort()
  if (files.length === 0)
    throw new Error(`No parsed set in ${PARSED_DIR}: run npm run parse first`)

  const corrections = existsSync(CORRECTIONS_FILE)
    ? z
        .array(CorrectionSchema)
        .parse(JSON.parse(await readFile(CORRECTIONS_FILE, 'utf8')))
    : []
  const pending = new Set(corrections)
  const artists = existsSync(ARTISTS_FILE)
    ? ArtistsSchema.parse(JSON.parse(await readFile(ARTISTS_FILE, 'utf8')))
    : {}
  const artistsMatched = new Set<string>()

  await rm(NORMALIZED_DIR, { recursive: true, force: true })
  await rm(REJECTS_DIR, { recursive: true, force: true })
  await mkdir(NORMALIZED_DIR, { recursive: true })

  let validCount = 0
  let rejectCount = 0
  const bySet = new Map<string, CardInput[]>()
  const corrected: { file: string; cards: Raw[] }[] = []
  for (const file of files) {
    const parsed = JSON.parse(
      await readFile(join(PARSED_DIR, file), 'utf8'),
    ) as Raw[]
    const { cards, unmatched } = applyCorrections(parsed, corrections)
    for (const c of corrections) if (!unmatched.includes(c)) pending.delete(c)
    corrected.push({ file, cards })
  }
  // Cards the list lacks altogether join the parsed cards of their set, before normalization.
  const added = existsSync(EXTRA_CARDS_FILE)
    ? extraCards(
        JSON.parse(await readFile(EXTRA_CARDS_FILE, 'utf8')),
        new Set(corrected.flatMap((f) => f.cards.map((c) => String(c.code)))),
      )
    : { cards: [], errors: [] }
  // A set the list does not have yet (EB-06 from its previews) gets its own file.
  for (const card of added.cards) {
    const file = `${String(card.set)}.json`
    const target = corrected.find((f) => f.file === file)
    if (target) target.cards.push(card)
    else corrected.push({ file, cards: [card] })
  }
  for (const error of added.errors) console.log(`invalid extra card  ${error}`)
  const split = splitSpecialRarities(corrected.flatMap((f) => f.cards))
  let offset = 0
  for (const { file, cards: fileCards } of corrected) {
    const cards = split.slice(offset, (offset += fileCards.length))
    const { valid, rejects } = normalizeCards(cards)
    validCount += valid.length
    rejectCount += rejects.length
    if (valid.length > 0) bySet.set(file.replace(/\.json$/, ''), valid)
    if (rejects.length > 0) {
      await mkdir(REJECTS_DIR, { recursive: true })
      await writeJson(REJECTS_DIR, file, rejects)
      for (const r of rejects) {
        const id = (r.card as Raw).code
        console.log(
          `reject  ${String(id)}: ${r.issues.map((i) => `${i.path} ${i.message}`).join('; ')}`,
        )
      }
    }
  }
  for (const c of pending) {
    console.log(`unmatched correction  ${printKey(c.code, c.artVariant)}`)
  }

  // DON!! cards entered by hand go into the file of their set.
  const don = existsSync(DON_CARDS_FILE)
    ? validateDonCards(JSON.parse(await readFile(DON_CARDS_FILE, 'utf8')))
    : { cards: [], errors: [] }
  for (const error of don.errors) console.log(`invalid DON!!  ${error}`)
  validCount += don.cards.length
  // Trophy cards too, in their own set TR.
  const trophies = existsSync(TROPHY_CARDS_FILE)
    ? validateDonCards(
        JSON.parse(await readFile(TROPHY_CARDS_FILE, 'utf8')),
        'Trophy',
        'data/trophy-cards.json',
      )
    : { cards: [], errors: [] }
  for (const error of trophies.errors) console.log(`invalid trophy  ${error}`)
  validCount += trophies.cards.length
  // Prints of other languages, built on the base print of their number, join their set too.
  const foreign = existsSync(FOREIGN_PRINTS_FILE)
    ? foreignPrints(
        JSON.parse(await readFile(FOREIGN_PRINTS_FILE, 'utf8')),
        bySet,
      )
    : { cards: [], errors: [] }
  for (const error of foreign.errors)
    console.log(`invalid foreign print  ${error}`)
  validCount += foreign.cards.length
  // English prints out of the list (TCGplayer), built the same way.
  const extra = existsSync(EXTRA_PRINTS_FILE)
    ? extraPrints(JSON.parse(await readFile(EXTRA_PRINTS_FILE, 'utf8')), bySet)
    : { cards: [], errors: [] }
  for (const error of extra.errors) console.log(`invalid extra print  ${error}`)
  validCount += extra.cards.length
  const merged = addDonCards(
    addDonCards(
      addDonCards(bySet, [...don.cards, ...trophies.cards]),
      foreign.cards,
    ),
    extra.cards,
  )
  const withArtists = new Map<string, CardInput[]>()
  for (const [set, cards] of merged) {
    const applied = applyArtists(cards, artists)
    for (const id of applied.matched) artistsMatched.add(id)
    withArtists.set(set, applied.cards)
  }
  // Last: the print files, artists and corrections above go by the ids of their sources.
  const renumbered = renumberPrints(
    withArtists,
    new Set(extra.cards.map(cardId)),
  )
  const eventErrors = unknownEvents(
    [...renumbered.bySet.values()].flat(),
    new Set((await readEvents()).map((e) => e.code)),
  )
  for (const error of eventErrors) console.log(`invalid event  ${error}`)
  for (const [set, cards] of renumbered.bySet) {
    await writeJson(NORMALIZED_DIR, `${set}.json`, cards)
  }
  const artistsUnmatched = Object.keys(artists).filter(
    (id) => !artistsMatched.has(id),
  )
  for (const id of artistsUnmatched) console.log(`unmatched artists  ${id}`)
  console.log(
    `${validCount} valid cards in ${NORMALIZED_DIR} (${don.cards.length} DON!!, ${foreign.cards.length} other languages, ${extra.cards.length} out of the list), ${rejectCount} rejected${rejectCount ? ` (see ${REJECTS_DIR})` : ''}, ${corrections.length - pending.size} corrected, ${artistsMatched.size} with illustrators, ${renumbered.renamed.size} renumbered`,
  )
  if (
    rejectCount > 0 ||
    pending.size > 0 ||
    don.errors.length > 0 ||
    foreign.errors.length > 0 ||
    added.errors.length > 0 ||
    extra.errors.length > 0 ||
    eventErrors.length > 0 ||
    artistsUnmatched.length > 0
  ) {
    process.exitCode = 1
  }
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
