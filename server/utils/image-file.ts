import { createReadStream, existsSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { H3Event } from 'h3'
import {
  imageFile,
  LANGUAGES,
  PRINT_ID,
  type Language,
} from '#shared/card-values'

/** Card images change only with a new extraction: a month in browser caches. */
const MAX_AGE_SECONDS = 30 * 24 * 3600

/**
 * Streams an image file with its type, size, date and a long browser cache. Returns null
 * when nothing is at `path`, so the caller can try another name or answer 404. The caller
 * builds `path` from a validated id: this function trusts it.
 */
export async function sendImageFile(
  event: H3Event,
  path: string,
  type: string,
): Promise<ReturnType<typeof sendStream> | null> {
  const info = await stat(path).catch(() => null)
  if (!info?.isFile()) return null
  setResponseHeaders(event, {
    'Content-Type': type,
    'Content-Length': String(info.size),
    'Cache-Control': `public, max-age=${MAX_AGE_SECONDS}`,
    'Last-Modified': info.mtime.toUTCString(),
  })
  return sendStream(event, createReadStream(path))
}

/**
 * Serves the WebP named by the route's `file` param from `dir`, or answers 404. `isName`
 * checks the name without `.webp` first: a name it accepts cannot leave the folder.
 */
export async function serveWebp(
  event: H3Event,
  dir: string,
  isName: (name: string) => boolean,
): Promise<ReturnType<typeof sendStream>> {
  const file = getRouterParam(event, 'file') ?? ''
  if (!file.endsWith('.webp') || !isName(file.slice(0, -'.webp'.length))) {
    throw imageNotFound()
  }
  const sent = await sendImageFile(
    event,
    join(resolve(dir), file),
    'image/webp',
  )
  if (!sent) throw imageNotFound()
  return sent
}

/**
 * Serves the image of print `id` in `lang` ("en", "fr"…) from `dir`, filed as imageFile names
 * it, or answers 404. The language list and the id format keep any path out of the folder.
 */
export async function servePrintImage(
  event: H3Event,
  dir: string,
  lang: string,
  id: string,
): Promise<ReturnType<typeof sendStream>> {
  const language = lang.toUpperCase()
  if (
    lang !== lang.toLowerCase() ||
    !(LANGUAGES as readonly string[]).includes(language) ||
    !PRINT_ID.test(id)
  ) {
    throw imageNotFound()
  }
  const sent = await sendImageFile(
    event,
    join(resolve(dir), imageFile(id, language)),
    'image/webp',
  )
  if (!sent) throw imageNotFound()
  return sent
}

/** Languages print `id` has an image in, filed in `dir` as imageFile names it. */
export function imageLanguages(dir: string, id: string): Language[] {
  return LANGUAGES.filter((lang) =>
    existsSync(join(resolve(dir), imageFile(id, lang))),
  )
}

/** Name of a product or sleeve image: "dp01", "sleeve-15-enel". */
export const isImageSlug = (name: string): boolean =>
  /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)

export function imageNotFound(): Error {
  return createError({ statusCode: 404, statusMessage: 'Image not found' })
}
