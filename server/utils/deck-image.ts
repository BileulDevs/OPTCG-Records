import { join, resolve } from 'node:path'
import sharp from 'sharp'
import { imageFile, PRINT_ID } from '#shared/card-values'

/** Of a deck too small to show three cards of its own. */
const DEFAULT_CARDS = ['OP09-093_p2', 'OP09-051_p2', 'OP09-004_p2']
/** Centers of the cards on server/assets/og/decklist.jpg: the middle one, left, right. */
const PLACES = [
  { x: 935, y: 285, width: 300, angle: 0 },
  { x: 825, y: 331, width: 270, angle: -14 },
  { x: 1070, y: 331, width: 270, angle: 14 },
]
/** Of the middle card on the two others, whose own shadows are part of the background. */
const SHADOW = {
  input: Buffer.from(`<svg width="510" height="630">
    <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="30"/></filter>
    <rect x="105" y="99" width="300" height="419" rx="14" fill-opacity="0.7" filter="url(#blur)"/>
  </svg>`),
  left: 680,
  top: 0,
}
const CARD_RATIO = 838 / 600
const CORNER = 14

/** The files of three cards, in the first language each has a picture in; null if one has none. */
function pictures(dir: string, ids: string[]): string[] | null {
  const files = ids.flatMap((id) => {
    const [language] = PRINT_ID.test(id) ? imageLanguages(dir, id) : []
    return language ? join(resolve(dir), imageFile(id, language)) : []
  })
  return ids.length === PLACES.length && files.length === ids.length
    ? files
    : null
}

async function drawCard(
  file: string,
  { x, y, width, angle }: (typeof PLACES)[number],
) {
  const height = Math.round(width * CARD_RATIO)
  const shape = `<svg width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${CORNER}"/></svg>`
  const rounded = await sharp(file)
    .resize(width, height)
    .composite([{ input: Buffer.from(shape), blend: 'dest-in' }])
    .png({ compressionLevel: 0 })
    .toBuffer()
  const { data, info } = await sharp(rounded)
    .rotate(angle, { background: 'transparent' })
    .png({ compressionLevel: 0 })
    .toBuffer({ resolveWithObject: true })
  return {
    input: data,
    left: Math.round(x - info.width / 2),
    top: Math.round(y - info.height / 2),
  }
}

/** Link preview of a decklist (1200 × 630), with three cards, the middle one first. */
export async function deckImage(dir: string, ids: string[]): Promise<Buffer> {
  const background =
    (await useStorage('assets:server').getItemRaw('og:decklist.jpg'))!
  const files = pictures(dir, ids) ?? pictures(dir, DEFAULT_CARDS) ?? []
  const [middle, ...sides] = await Promise.all(
    files.map((file, i) => drawCard(file, PLACES[i]!)),
  )
  return sharp(Buffer.from(background))
    .composite(middle ? [...sides, SHADOW, middle] : [])
    .jpeg({ quality: 88 })
    .toBuffer()
}
