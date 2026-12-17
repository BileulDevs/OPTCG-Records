import { writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'

/** Where the name goes on server/assets/og/decklist.jpg, under "DECKLIST". */
const BOX = { left: 72, top: 258, width: 570, height: 205 }
/** The largest size at which the name fits is used. */
const SIZES = [80, 66, 54, 44, 36]
const COLOR = '#ffc53d'

/** What the title font cannot draw (emoji, Japanese…), which would show as empty boxes. */
const NOT_DRAWN =
  /[^\p{Script=Latin}\p{Script=Cyrillic}0-9\p{P}\p{Zs}$€+=<>|~×]/gu
const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
}

const asset = async (name: string) =>
  Buffer.from((await useStorage('assets:server').getItemRaw(`og:${name}`))!)

// The text renderer only reads fonts from a file, and the built server holds its assets in
// its own code.
let font: Promise<string> | undefined
async function writeFont(): Promise<string> {
  const path = join(tmpdir(), `deck-title-${process.pid}.ttf`)
  await writeFile(path, await asset('Unbounded-ExtraBold.ttf'))
  return path
}

async function drawName(name: string) {
  const fontfile = await (font ??= writeFont())
  const text = name.replace(/[&<>]/g, (c) => ENTITIES[c]!)
  for (const size of SIZES) {
    const isLast = size === SIZES.at(-1)
    const drawn = await sharp({
      text: {
        text: `<span foreground="${COLOR}" letter_spacing="${-size * 35}">${text}</span>`,
        font: `Unbounded ExtraBold ${size}`,
        fontfile,
        width: BOX.width,
        dpi: 72,
        rgba: true,
        // Long words are only cut when nothing else fits.
        wrap: isLast ? 'word-char' : 'word',
      },
    })
      .png()
      .toBuffer({ resolveWithObject: true })
    const { width, height } = drawn.info
    if (width <= BOX.width && height <= BOX.height) return drawn.data
    if (isLast)
      return sharp(drawn.data)
        .resize({ ...BOX, fit: 'inside', withoutEnlargement: true })
        .toBuffer()
  }
}

/** Link preview of a decklist (1200 × 630): the site's, with the name of the list. */
export async function deckImage(name: string): Promise<Buffer> {
  const background = await asset('decklist.jpg')
  const drawable = name.normalize('NFC').replace(NOT_DRAWN, '').trim()
  const input = drawable ? await drawName(drawable) : undefined
  if (!input) return background
  return sharp(background)
    .composite([{ input, left: BOX.left, top: BOX.top }])
    .jpeg({ quality: 88 })
    .toBuffer()
}
