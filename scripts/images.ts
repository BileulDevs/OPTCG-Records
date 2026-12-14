// Download card images from the official list into the images folder, one file per print.
// Usage: npm run images                (every normalized card)
//        npm run images -- OP-01 ST-11 (chosen sets)
// The folder is NUXT_IMAGES_DIR (default data/images/cards), the one the site serves; DON!!
// images go to NUXT_DON_IMAGES_DIR (default data/images/don), kept at their own size.
// Each image is saved as <lang>/<SET>/<id>.webp (imageFile), 600 px (needs ffmpeg, see scripts/webp.ts); the corners
// TCGplayer fills with white (data/extra-prints.json) are made transparent. Images
// already on disk are never requested again, so an interrupted run resumes where it
// stopped; delete a file to fetch it again. sources.json, next to the images, keeps the URL each
// one came from: when the renumbering (scripts/renumber.ts) gives an id to another print, its
// URL changes and the image is fetched again. The official site forbids showing its images on
// other sites (Cross-Origin-Resource-Policy: same-site), hence a copy served by Punk-Records.
import 'dotenv/config'
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { imageFile, PRINT_ID } from '../shared/card-values.ts'
import type { CardInput } from '../shared/schemas/card.ts'
import { cardId } from '../shared/card-data.ts'
import { MIN_DELAY_MS, normalizeSetCode, USER_AGENT } from './scrape.ts'
import {
  CARD_WEBP,
  DON_WEBP,
  saveAsWebp,
  TCG_CARD_WEBP,
  type WebpOptions,
} from './webp.ts'

const ROOT = join(import.meta.dirname, '..')
const NORMALIZED_DIR = join(ROOT, 'data', 'normalized')

/** Official print id, safe as a file name: "OP01-001", "OP01-001_p1". */
export const IMAGE_ID = PRINT_ID

export interface ImageTarget {
  id: string
  url: string
  /** Where it goes in the images folder: "en/OP01/OP01-001.webp". */
  file: string
}

/** Folder of the card images, shared with the server (runtimeConfig.imagesDir). */
export function imagesDir(env: NodeJS.ProcessEnv = process.env): string {
  return resolve(env.NUXT_IMAGES_DIR || join('data', 'images', 'cards'))
}

/** Folder of the DON!! images, shared with the server (runtimeConfig.donImagesDir). */
export function donImagesDir(env: NodeJS.ProcessEnv = process.env): string {
  return resolve(env.NUXT_DON_IMAGES_DIR || join('data', 'images', 'don'))
}

/** URL each image on disk came from, by print id. */
export type ImageSources = Record<string, string>

/** File of the ImageSources, in the images folder. */
export const SOURCES_FILE = 'sources.json'

/**
 * Images to download: cards with an image URL, of the chosen sets, not on disk yet or on disk
 * from another URL than theirs (an image with no known URL is kept).
 */
export function imageTargets(
  cards: (Pick<CardInput, 'code' | 'artVariant' | 'imageUrl' | 'set'> & {
    language?: string
  })[],
  existing: Set<string>,
  sets: string[] = [],
  sources: ImageSources = {},
): ImageTarget[] {
  return cards
    .filter((card) => sets.length === 0 || sets.includes(card.set))
    .flatMap((card) => {
      const id = cardId(card)
      const file = imageFile(id, card.language ?? 'EN')
      const stale =
        !existing.has(file) || (id in sources && sources[id] !== card.imageUrl)
      return card.imageUrl && IMAGE_ID.test(id) && stale
        ? [{ id, url: card.imageUrl, file }]
        : []
    })
}

/** Image types the lists serve: PNG, WebP on the French one, JPEG on TCGplayer. */
const IMAGE_TYPES = new Set(['image/png', 'image/webp', 'image/jpeg'])

/** TCGplayer fills the card corners with white: they are made transparent again. */
export function webpOptionsFor(url: string): WebpOptions {
  return new URL(url).hostname === 'tcgplayer-cdn.tcgplayer.com'
    ? TCG_CARD_WEBP
    : CARD_WEBP
}

async function download(
  target: ImageTarget,
  dir: string,
  options: WebpOptions,
): Promise<void> {
  const response = await fetch(target.url, {
    headers: { 'User-Agent': USER_AGENT },
  })
  const type = response.headers.get('content-type') ?? ''
  if (!response.ok || !IMAGE_TYPES.has(type.split(';')[0]!.trim())) {
    throw new Error(`HTTP ${response.status} ${type}`)
  }
  // Re-encoded as the WebP the site serves (scripts/webp.ts).
  await saveAsWebp(
    new Uint8Array(await response.arrayBuffer()),
    join(dir, target.file),
    options,
  )
}

/** Download the images of `cards` missing from `dir`; returns the ids that failed. */
async function downloadInto(
  cards: CardInput[],
  dir: string,
  sets: string[],
  optionsFor: (url: string) => WebpOptions,
): Promise<string[]> {
  await mkdir(dir, { recursive: true })
  // Paths below the folder, with "/" as imageFile writes them.
  const existing = new Set(
    (existsSync(dir) ? await readdir(dir, { recursive: true }) : []).map((f) =>
      f.replaceAll('\\', '/'),
    ),
  )
  const sourcesFile = join(dir, SOURCES_FILE)
  const sources: ImageSources = existsSync(sourcesFile)
    ? JSON.parse(await readFile(sourcesFile, 'utf8'))
    : {}
  const targets = imageTargets(cards, existing, sets, sources)
  console.log(
    `${targets.length} images to download into ${dir} (about ${Math.ceil((targets.length * MIN_DELAY_MS) / 60_000)} min)`,
  )

  const failed: string[] = []
  for (const [index, target] of targets.entries()) {
    if (index > 0) await new Promise((r) => setTimeout(r, MIN_DELAY_MS))
    try {
      await download(target, dir, optionsFor(target.url))
      sources[target.id] = target.url
    } catch (error) {
      failed.push(target.id)
      console.error(
        `${target.id}: ${error instanceof Error ? error.message : error}`,
      )
    }
    if ((index + 1) % 100 === 0) console.log(`${index + 1}/${targets.length}`)
  }
  await writeFile(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`)
  console.log(
    `${targets.length - failed.length} downloaded, ${failed.length} failed`,
  )
  return failed
}

async function main(): Promise<void> {
  const sets = process.argv.slice(2).map(normalizeSetCode)
  const files = (await readdir(NORMALIZED_DIR).catch(() => [])).filter((f) =>
    f.endsWith('.json'),
  )
  if (files.length === 0) {
    throw new Error(
      `No normalized set in ${NORMALIZED_DIR}: run npm run normalize first`,
    )
  }
  const cards: CardInput[] = []
  for (const file of files) {
    cards.push(
      ...(JSON.parse(
        await readFile(join(NORMALIZED_DIR, file), 'utf8'),
      ) as CardInput[]),
    )
  }

  const dons = cards.filter((card) => card.type === 'DON')
  const failed = [
    ...(await downloadInto(
      cards.filter((card) => card.type !== 'DON'),
      imagesDir(),
      sets,
      (url) => webpOptionsFor(url),
    )),
    ...(await downloadInto(dons, donImagesDir(), sets, () => DON_WEBP)),
  ]
  if (failed.length > 0) process.exitCode = 1
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
