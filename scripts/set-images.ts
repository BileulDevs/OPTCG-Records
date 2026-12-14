// Download the product image of each set (data/set-images.json, read from the official
// product list) and the poster of each event (data/events.json, cropped to drop its frame),
// one WebP file per code. Usage: npm run set-images
// The folders are NUXT_SET_IMAGES_DIR and NUXT_EVENT_IMAGES_DIR (default data/images/sets and
// data/images/events), the ones the site serves.
// Images already on disk are never requested again; delete a file to fetch it again.
import 'dotenv/config'
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { z } from 'zod'
import { SetCodeSchema } from '../shared/schemas/card.ts'
import { type EventInput, readEvents } from './events.ts'
import { MIN_DELAY_MS, USER_AGENT } from './scrape.ts'
import { PRODUCT_WEBP, saveAsWebp } from './webp.ts'

const ROOT = join(import.meta.dirname, '..')
const SET_IMAGES_FILE = join(ROOT, 'data', 'set-images.json')

/** data/set-images.json: set code → URL of its product image on the official site. */
export const SetImagesSchema = z.record(SetCodeSchema, z.url())

/** Folder of the set images, shared with the server (runtimeConfig.setImagesDir). */
export function setImagesDir(env: NodeJS.ProcessEnv = process.env): string {
  return resolve(env.NUXT_SET_IMAGES_DIR || join('data', 'images', 'sets'))
}

/** Folder of the event posters, shared with the server (runtimeConfig.eventImagesDir). */
export function eventImagesDir(env: NodeJS.ProcessEnv = process.env): string {
  return resolve(env.NUXT_EVENT_IMAGES_DIR || join('data', 'images', 'events'))
}

interface ImageTarget {
  /** Set or event code: the file name. */
  code: string
  url: string
  crop?: string
}

/** Sets whose image is not on disk yet ("OP-01.webp"), in code order. */
export function setImageTargets(
  images: Record<string, string>,
  existing: Set<string>,
): ImageTarget[] {
  return Object.entries(images)
    .filter(([code]) => !existing.has(`${code}.webp`))
    .map(([code, url]) => ({ code, url }))
}

/** Events with a poster not on disk yet ("CS-2024.webp"), with their crop. */
export function eventImageTargets(
  events: Pick<EventInput, 'code' | 'image'>[],
  existing: Set<string>,
): ImageTarget[] {
  return events.flatMap(({ code, image }) =>
    image && !existing.has(`${code}.webp`) ? [{ code, ...image }] : [],
  )
}

async function download(target: ImageTarget, dir: string): Promise<void> {
  const response = await fetch(target.url, {
    headers: { 'User-Agent': USER_AGENT },
  })
  const type = response.headers.get('content-type') ?? ''
  // Posters may be PNG: ffmpeg decodes any image, and fails on anything else.
  if (!response.ok || !type.startsWith('image/')) {
    throw new Error(`HTTP ${response.status} ${type}`)
  }
  // Re-encoded without its metadata, at most 600 px (scripts/webp.ts).
  await saveAsWebp(
    new Uint8Array(await response.arrayBuffer()),
    join(dir, `${target.code}.webp`),
    { ...PRODUCT_WEBP, crop: target.crop },
  )
}

/** Files already in a folder, which it creates if needed. */
async function filesIn(dir: string): Promise<Set<string>> {
  await mkdir(dir, { recursive: true })
  return new Set(existsSync(dir) ? await readdir(dir) : [])
}

async function main(): Promise<void> {
  const images = SetImagesSchema.parse(
    JSON.parse(await readFile(SET_IMAGES_FILE, 'utf8')),
  )
  const setDir = setImagesDir()
  const eventDir = eventImagesDir()
  const targets = [
    ...setImageTargets(images, await filesIn(setDir)).map((target) => ({
      target,
      dir: setDir,
    })),
    ...eventImageTargets(await readEvents(), await filesIn(eventDir)).map(
      (target) => ({ target, dir: eventDir }),
    ),
  ]
  console.log(`${targets.length} set images and event posters to download`)

  const failed: string[] = []
  for (const [index, { target, dir }] of targets.entries()) {
    if (index > 0) await new Promise((r) => setTimeout(r, MIN_DELAY_MS))
    try {
      await download(target, dir)
    } catch (error) {
      failed.push(target.code)
      console.error(
        `${target.code}: ${error instanceof Error ? error.message : error}`,
      )
    }
  }
  console.log(
    `${targets.length - failed.length} downloaded, ${failed.length} failed`,
  )
  if (failed.length > 0) process.exitCode = 1
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
