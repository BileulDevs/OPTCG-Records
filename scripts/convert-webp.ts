// Encode the images already on disk as WebP (see scripts/webp.ts): card images at 600 px,
// DON!! at their own size, as <id>.webp next to the source, in every language and set folder. The PNG and JPEG sources stay:
// delete them once the site is checked. Safe to run again: an image whose WebP exists is
// skipped, so an interrupted run resumes where it stopped.
// Usage: npm run convert-webp
import 'dotenv/config'
import { readdir, statfs } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { join, resolve } from 'node:path'
import { PRINT_ID } from '../shared/card-values.ts'
import { imagesDir } from './images.ts'
import { CARD_WEBP, DON_WEBP, toWebp, type WebpOptions } from './webp.ts'

/** A source image: "<print id>.png", ".jpg" or ".jpeg", maybe below folders ("en/OP01/…"). */
const SOURCE_FILE = /^((?:.+\/)?)([^/]+)\.(png|jpe?g)$/
/** Upper bound of one encoded image, for the free space check (600 px cards: ~120 KB). */
const BYTES_PER_IMAGE = 200 * 1024

export interface WebpTask {
  input: string
  output: string
}

/**
 * WebP files to write in a folder of images, from the names of its files: one per print
 * with a PNG or JPEG and no WebP yet. A print that only has a WebP (the French list) is
 * already done.
 */
export function webpTasks(files: string[]): WebpTask[] {
  const existing = new Set(files)
  const tasks = new Map<string, WebpTask>()
  for (const file of files) {
    const [, folder, id] = SOURCE_FILE.exec(file) ?? []
    const output = `${folder}${id}.webp`
    if (!id || !PRINT_ID.test(id) || existing.has(output)) continue
    // A print with both: the PNG (lossless) is the better source.
    if (!tasks.has(output) || file.endsWith('.png')) {
      tasks.set(output, { input: file, output })
    }
  }
  return [...tasks.values()]
}

/** Run `work` on every item, `limit` at a time. */
async function inPool<T>(
  items: T[],
  limit: number,
  work: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0
  const worker = async () => {
    while (next < items.length) await work(items[next++]!)
  }
  await Promise.all(Array.from({ length: limit }, worker))
}

async function convertFolder(
  dir: string,
  options: WebpOptions,
): Promise<number> {
  const files = await readdir(dir, { recursive: true }).catch(() => null)
  if (!files) {
    console.log(`${dir}: missing, skipped`)
    return 0
  }
  const tasks = webpTasks(files.map((f) => f.replaceAll('\\', '/')))
  const { bavail, bsize } = await statfs(dir)
  if (bavail * bsize < tasks.length * BYTES_PER_IMAGE) {
    throw new Error(`${dir}: not enough free space for ${tasks.length} images`)
  }
  console.log(`${dir}: ${tasks.length} images to encode`)
  let failed = 0
  await inPool(
    tasks,
    Math.max(1, availableParallelism() - 1),
    async ({ input, output }) => {
      try {
        await toWebp(join(dir, input), join(dir, output), options)
      } catch (error) {
        failed++
        console.error(
          `${input}: ${error instanceof Error ? error.message : error}`,
        )
      }
    },
  )
  console.log(`${dir}: ${tasks.length - failed} encoded, ${failed} failed`)
  return failed
}

async function main(): Promise<void> {
  const donDir = resolve(
    process.env.NUXT_DON_IMAGES_DIR || join('data', 'images', 'don'),
  )
  const failed =
    (await convertFolder(imagesDir(), CARD_WEBP)) +
    (await convertFolder(donDir, DON_WEBP))
  // The sources are kept: replace a broken one, then run again for the missing WebP.
  if (failed) throw new Error(`${failed} images could not be encoded`)
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  })
}
