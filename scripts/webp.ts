// WebP encoding of the downloaded images, with ffmpeg (already needed by scrape-sleeves).
// Re-encoding strips the EXIF and ICC metadata and checks the file really is an image: a
// file ffmpeg cannot decode fails the conversion.
import { execFile } from 'node:child_process'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { promisify } from 'node:util'

const run = promisify(execFile)

export interface WebpOptions {
  /** Maximum width in pixels; a smaller image keeps its own. Undefined: never resized. */
  width?: number
  /** libwebp quality, 0–100. */
  quality: number
  /** Make the square corners transparent, as on the official images (TCGplayer fills them). */
  roundCorners?: boolean
  /** ffmpeg crop "w:h:x:y", applied first (the frame around the event posters). */
  crop?: string
}

/** Card images: one 600 px size, for the grids, the card page and the 3D viewer. */
export const CARD_WEBP: WebpOptions = { width: 600, quality: 80 }
/** TCGplayer card images: square corners filled with white, rounded here. */
export const TCG_CARD_WEBP: WebpOptions = { ...CARD_WEBP, roundCorners: true }
/** DON!! images: kept at their own size (251 px), smaller than the cards. */
export const DON_WEBP: WebpOptions = { quality: 80 }
/** Set and product pictures (670 px squares on the official site). */
export const PRODUCT_WEBP: WebpOptions = { width: 600, quality: 80 }

/** Corner radius of the official card images: 29 px at 600 px wide. */
const CORNER_RATIO = 29 / 600
// Alpha of a pixel from its distance to the centre of its corner's circle, antialiased.
const ROUND_CORNERS =
  `format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='` +
  `st(0,W*${CORNER_RATIO});` +
  `clip((ld(0)+0.5-hypot(max(0,max(ld(0)-X-0.5,X+0.5-(W-ld(0)))),` +
  `max(0,max(ld(0)-Y-0.5,Y+0.5-(H-ld(0))))))*255,0,255)'`

/** ffmpeg arguments encoding `input` into `output` as WebP. */
export function webpArgs(
  input: string,
  output: string,
  { width, quality, roundCorners, crop }: WebpOptions,
): string[] {
  return [
    ...['-v', 'error', '-y', '-i', input],
    ...filters(width, roundCorners, crop),
    ...['-map_metadata', '-1', '-c:v', 'libwebp', '-quality', String(quality)],
    ...['-f', 'webp', output],
  ]
}

function filters(
  width?: number,
  roundCorners?: boolean,
  crop?: string,
): string[] {
  const chain = [
    ...(crop ? [`crop=${crop}`] : []),
    ...(width ? [`scale=w='min(${width},iw)':h=-1`] : []),
    ...(roundCorners ? [ROUND_CORNERS] : []),
  ]
  return chain.length > 0 ? ['-vf', chain.join(',')] : []
}

/**
 * Encode `input` into `output` as WebP. Written under a temporary name first: an
 * interrupted or failed run never leaves a half image, and the source is never touched.
 */
export async function toWebp(
  input: string,
  output: string,
  options: WebpOptions,
): Promise<void> {
  const part = `${output}.part`
  await mkdir(dirname(output), { recursive: true })
  try {
    await run('ffmpeg', webpArgs(input, part, options))
    await rename(part, output)
  } catch (error) {
    await rm(part, { force: true })
    throw error
  }
}

/** Write downloaded image bytes as WebP at `output`, through a temporary source file. */
export async function saveAsWebp(
  bytes: Uint8Array,
  output: string,
  options: WebpOptions,
): Promise<void> {
  const source = `${output}.source`
  await mkdir(dirname(output), { recursive: true })
  await writeFile(source, bytes)
  try {
    await toWebp(source, output, options)
  } finally {
    await rm(source, { force: true })
  }
}
