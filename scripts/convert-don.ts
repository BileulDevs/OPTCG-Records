// Turn a DON!! extraction (cards.json + images, saved from Cardmarket pages) into
// data/don-cards.json and data/images/don/, the format npm run normalize reads.
// Usage: node scripts/convert-don.ts <folder with cards.json and images/>
// Rules (docs/card-data.md, "Cartes DON!!"):
// - entries showing the same visual (same name without "(V.n)", same set) become one card,
//   its versions and languages become variants: the English print first;
// - "-JP" sets and "Japan" names are Japanese prints, "Chinese" names Chinese ones;
// - per language, the first version is STANDARD (PROMO for promos), the next GOLD (FOIL in
//   premium boosters);
// - the set comes from the name when it cites one (EB04 - Egghead), else from Cardmarket's.
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { CardInput } from '../shared/schemas/card.ts'
import { imageFile } from '../shared/card-values.ts'
import { parseSeries } from './scrape.ts'
import { setNames } from './import.ts'
import { DON_WEBP, toWebp } from './webp.ts'

const ROOT = join(import.meta.dirname, '..')
const OUTPUT_FILE = join(ROOT, 'data', 'don-cards.json')
const IMAGES_DIR = join(ROOT, 'data', 'images', 'don')
const SCRAPED_INDEX = join(ROOT, 'data', 'raw', 'scraped', 'index.html')

/** One entry of the extraction. */
export interface RawDon {
  id: string
  name: string
  set: string
  image: string | null
}

type Language = 'EN' | 'JP' | 'CN'

export interface DonEntry {
  raw: RawDon
  /** What the DON!! shows, without set tokens: "Lucci", "Luffy & Loki", "" for a set DON!!. */
  subject: string
  set: string
  language: Language
  version: number
}

/** Cardmarket set codes that hold promos rather than a product of the official list. */
const PROMO_SETS = new Set(['OPPR', 'STP', 'UP', 'DEMO'])

/** "OP17" -> "OP-17", "PRB01-JP" -> "PRB-01", "ST-10" -> "ST-10", promos -> "P". */
export function projectSet(cardmarketSet: string): string {
  const code = cardmarketSet.replace(/-JP$/, '')
  if (PROMO_SETS.has(code)) return 'P'
  const match = /^([A-Z]+)-?(\d{2})$/.exec(code)
  return match ? `${match[1]}-${match[2]}` : code
}

/** A set cited in a name ("EB04 - Egghead", "Heroines EB03"), as a project set code. */
function citedSet(text: string): string | null {
  const match = /\b(OP|EB|PRB|ST)-?(\d{2})\b/.exec(text)
  return match ? `${match[1]}-${match[2]}` : null
}

/** Read one extraction entry: its subject, set, language and version number. */
export function parseEntry(raw: RawDon): DonEntry {
  // "OP17\n   Don!! (OP17 Luffy & Loki) (V.2)" -> groups ["OP17 Luffy & Loki", "V.2"]
  const text = raw.name.replace(/\s+/g, ' ').trim()
  const groups = [...text.matchAll(/\(([^()]*)\)/g)].map((m) => m[1]!.trim())
  const versionGroup = groups.find((g) => /^V\.\d+$/.test(g))
  const descriptor = groups.find((g) => g !== versionGroup) ?? ''
  const set = citedSet(descriptor) ?? projectSet(raw.set)
  const subject = descriptor
    .replace(/\b(OP|EB|PRB|ST)-?\d{2}\b/g, '')
    .replace(/\bPRB\b/g, '')
    .replace(/^[\s\-–]+|[\s\-–]+$/g, '')
    .replace(/\s{2,}/g, ' ')
  const language: Language =
    /-JP$/.test(raw.set) || /\bJapan\b/i.test(descriptor)
      ? 'JP'
      : /\bChinese\b/i.test(descriptor)
        ? 'CN'
        : 'EN'
  return {
    raw,
    subject,
    set,
    language,
    version: versionGroup ? Number(versionGroup.slice(2)) : 1,
  }
}

const LANGUAGE_ORDER: Language[] = ['EN', 'JP', 'CN']

/** What every DON!! card prints: +1000 power during your turn. */
const DON_TEXT = 'Your Turn +1000'
const DON_EFFECT = { timing: 'passive', turn: 'yours', text: '+1000' } as const

/** Version of a print from its rank among the prints of its visual in its language. */
function rarity(set: string, rank: number): string {
  if (rank === 0) return set === 'P' ? 'PROMO' : 'STANDARD'
  return set.startsWith('PRB-') ? 'FOIL' : 'GOLD'
}

export interface ConvertedDon {
  card: CardInput
  /** Image of the extraction for this print, relative to its folder; null if it has none. */
  image: string | null
}

/** Group the entries into cards with their prints, numbered per set (OP17-DON01…). */
export function convertDons(
  raws: RawDon[],
  productNames: Map<string, string> = new Map(),
): ConvertedDon[] {
  // An entry without image is left out: the site only lists DON!! it can show.
  const entries = raws.filter((r) => r.image).map(parseEntry)
  const visuals = Map.groupBy(
    entries,
    (e) => `${e.set}|${e.subject.toLowerCase()}`,
  )
  const bySet = Map.groupBy([...visuals.values()], (group) => group[0]!.set)
  const converted: ConvertedDon[] = []
  for (const [set, groups] of [...bySet].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    const sorted = [...groups].sort((a, b) =>
      a[0]!.subject.localeCompare(b[0]!.subject, 'en', { numeric: true }),
    )
    sorted.forEach((group, index) => {
      const code = `${set.replace('-', '')}-DON${String(index + 1).padStart(2, '0')}`
      const prints = LANGUAGE_ORDER.flatMap((language) =>
        group
          .filter((e) => e.language === language)
          .sort((a, b) => a.version - b.version)
          .map((entry, rank) => ({ entry, rarity: rarity(set, rank) })),
      )
      // A DON!! of a whole set is named after it: "DON!! (OP-16)", "DON!! (Promo)".
      const subject = group[0]!.subject || (set === 'P' ? 'Promo' : set)
      prints.forEach(({ entry, rarity: version }, position) => {
        converted.push({
          card: {
            code,
            artVariant: position === 0 ? null : `p${position}`,
            name: `DON!! (${subject})`,
            type: 'DON',
            rarity: version as CardInput['rarity'],
            colors: [],
            cost: null,
            life: null,
            power: null,
            counter: null,
            attribute: [],
            traits: [],
            keywords: [],
            effects: [DON_EFFECT],
            trigger: null,
            effectText: DON_TEXT,
            block: null,
            imageUrl: null,
            set,
            obtainedFrom: productNames.has(set) ? [productNames.get(set)!] : [],
            sourceUrl: null,
            source: 'MANUAL',
            language: entry.language,
          },
          image: entry.raw.image,
        })
      })
    })
  }
  return converted
}

/** Extension of an image from its first bytes: the extraction names PNG files .jpg. */
export function imageExtension(
  bytes: Uint8Array,
): 'png' | 'jpg' | 'webp' | null {
  if (bytes[0] === 0x89 && bytes[1] === 0x50) return 'png'
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'jpg'
  if (bytes[8] === 0x57 && bytes[9] === 0x45) return 'webp'
  return null
}

async function main(): Promise<void> {
  const source = process.argv[2]
  if (!source)
    throw new Error('Usage: node scripts/convert-don.ts <extraction folder>')
  const raws = JSON.parse(
    await readFile(join(resolve(source), 'cards.json'), 'utf8'),
  ) as RawDon[]
  const names = existsSync(SCRAPED_INDEX)
    ? setNames(parseSeries(await readFile(SCRAPED_INDEX, 'utf8')))
    : new Map<string, string>()
  const converted = convertDons(raws, names)

  // The folder is rebuilt from the extraction: it holds nothing else.
  await rm(IMAGES_DIR, { recursive: true, force: true })
  await mkdir(IMAGES_DIR, { recursive: true })
  let images = 0
  for (const { card, image } of converted) {
    if (!image) continue
    const from = join(resolve(source), image)
    const bytes = await readFile(from)
    if (!imageExtension(bytes)) {
      throw new Error(`${image}: not a PNG, JPEG or WebP image`)
    }
    const id = card.artVariant ? `${card.code}_${card.artVariant}` : card.code
    // Re-encoded as WebP at its own size, whatever the extraction's format (scripts/webp.ts).
    await toWebp(from, join(IMAGES_DIR, imageFile(id, card.language)), DON_WEBP)
    images++
  }
  await writeFile(
    OUTPUT_FILE,
    `${JSON.stringify(
      converted.map((c) => c.card),
      null,
      2,
    )}\n`,
  )
  const cards = new Set(converted.map((c) => c.card.code)).size
  console.log(
    `${converted.length} DON!! prints in ${cards} cards -> ${OUTPUT_FILE}, ${images} images -> ${IMAGES_DIR}`,
  )
  const skipped = raws.filter((r) => !r.image).map((r) => r.id)
  if (skipped.length) console.log(`left out, no image: ${skipped.join(', ')}`)
  const left = (await readdir(IMAGES_DIR, { recursive: true })).filter((f) =>
    f.endsWith('.webp'),
  ).length
  if (left !== images)
    throw new Error(`${images} images copied, ${left} on disk`)
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
