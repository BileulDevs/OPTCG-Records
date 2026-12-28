import type { CardItem } from '#shared/schemas/card'

/** 16:9, which Discord and X show without cutting it. */
export const PICTURE_SIZE = { width: 1920, height: 1080 }
const MARGIN = 64
/** The column of the Leader and of the title. */
const SIDE = 400
const GAP = 24
const CARD_RATIO = 838 / 600
const MAX_CARD_WIDTH = 320
const TITLE_SIZES = [54, 44, 36, 28]
const TITLE_HEIGHT = 200

interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** Where each card goes, with the number of columns that shows them the largest. */
export function cardGrid(count: number, area: Box): Box[] {
  const [columns, width] = Array.from({ length: count }, (_, i) => {
    const rows = Math.ceil(count / (i + 1))
    const perColumn = (area.width - GAP * i) / (i + 1)
    const perRow = (area.height - GAP * (rows - 1)) / rows / CARD_RATIO
    return [i + 1, Math.min(perColumn, perRow, MAX_CARD_WIDTH)] as const
  }).reduce((best, tried) => (tried[1] >= best[1] ? tried : best))
  const height = width * CARD_RATIO
  return Array.from({ length: count }, (_, i) => ({
    x: area.x + (i % columns) * (width + GAP),
    y: area.y + Math.floor(i / columns) * (height + GAP),
    width,
    height,
  }))
}

/** A text on lines of this width: cut inside a word only when the word alone is too long. */
export function linesOf(
  text: string,
  width: number,
  measure: (text: string) => number,
): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    if (line && measure(`${line} ${word}`) <= width) {
      line += ` ${word}`
      continue
    }
    if (line) lines.push(line)
    line = ''
    for (const letter of word) {
      if (line && measure(line + letter) > width) {
        lines.push(line)
        line = ''
      }
      line += letter
    }
  }
  return line ? [...lines, line] : lines
}

export interface DeckPicture {
  title: string
  /** Its number of cards, in words. */
  total: string
  /** Address of the site, at the bottom. */
  site: string
  leader: CardItem | null
  lines: DeckLine[]
}

async function loadImage(card: CardItem): Promise<HTMLImageElement | null> {
  const image = new Image()
  image.src = cardImageUrl(card)
  // Without its picture, a card still shows its number.
  return image.decode().then(
    () => image,
    () => null,
  )
}

/** Only the first family: those after it stand in for it, and may not be on this device. */
const loadFont = (font: string, text: string) =>
  document.fonts.load(font.split(',')[0]!, text).catch(() => [])

/** The deck as a JPEG: its Leader and its name, then every card with its number of copies. */
export async function drawDeck(deck: DeckPicture): Promise<Blob> {
  const style = getComputedStyle(document.documentElement)
  const color = (value: string) =>
    style.getPropertyValue(value.replace(/^var\((.+)\)$/, '$1'))
  const display = (size: number) => `700 ${size}px ${color('--font-display')}`
  const mono = `26px ${color('--font-mono')}`
  const [images, leaderImage] = await Promise.all([
    Promise.all(deck.lines.map(({ card }) => loadImage(card))),
    deck.leader && loadImage(deck.leader),
    loadFont(display(40), `${deck.title}×0123456789`),
    loadFont(mono, deck.total + deck.site),
  ])

  const canvas = document.createElement('canvas')
  const { width, height } = Object.assign(canvas, PICTURE_SIZE)
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'

  function fill(box: Box, paint: string | CanvasGradient, radius = 0) {
    ctx.fillStyle = paint
    ctx.beginPath()
    ctx.roundRect(box.x, box.y, box.width, box.height, radius)
    ctx.fill()
  }
  function drawCard(box: Box, card: CardItem, image: HTMLImageElement | null) {
    const radius = box.width * 0.048
    fill(box, color('--color-raised-2'), radius)
    ctx.save()
    ctx.clip()
    if (image) ctx.drawImage(image, box.x, box.y, box.width, box.height)
    else {
      ctx.fillStyle = color('--color-muted')
      ctx.font = mono
      ctx.textAlign = 'center'
      ctx.fillText(
        card.id,
        box.x + box.width / 2,
        box.y + box.height / 2,
        box.width - GAP,
      )
    }
    ctx.restore()
  }
  function drawCopies(box: Box, count: number) {
    const size = Math.max(20, box.width * 0.12)
    ctx.font = display(size)
    const text = `×${count}`
    const badge = {
      width: ctx.measureText(text).width + size,
      height: size * 1.7,
    }
    const x = box.x + box.width - badge.width + 8
    const y = box.y + box.height - badge.height + 10
    const ring = 5
    fill(
      {
        x: x - ring,
        y: y - ring,
        width: badge.width + ring * 2,
        height: badge.height + ring * 2,
      },
      color('--color-page'),
      badge.height,
    )
    fill({ x, y, ...badge }, color('--color-yolk'), badge.height)
    ctx.fillStyle = color('--color-on-yolk')
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x + size / 2, y + badge.height * 0.53)
    ctx.textBaseline = 'alphabetic'
  }

  fill({ x: 0, y: 0, width, height }, color('--color-page'))
  const colors = (deck.leader?.colors ?? []).map((c) => color(lightColor(c)))
  if (colors.length) {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, height)
    glow.addColorStop(0, colors[0]!)
    glow.addColorStop(1, 'transparent')
    ctx.globalAlpha = 0.28
    fill({ x: 0, y: 0, width, height }, glow)
    ctx.globalAlpha = 1
  }

  let y = MARGIN
  if (deck.leader) {
    const box = { x: MARGIN, y, width: SIDE, height: SIDE * CARD_RATIO }
    drawCard(box, deck.leader, leaderImage)
    y += box.height + 32
    const bar = ctx.createLinearGradient(MARGIN, 0, MARGIN + SIDE, 0)
    for (const [i, stop] of colors.entries())
      bar.addColorStop(i / Math.max(1, colors.length - 1), stop)
    fill({ x: MARGIN, y, width: SIDE, height: 6 }, bar, 3)
    y += 24
  }
  const titles = TITLE_SIZES.map((size) => {
    ctx.font = display(size)
    const lines = linesOf(deck.title, SIDE, (t) => ctx.measureText(t).width)
    return { size, lines, hasCut: lines.join(' ') !== deck.title }
  })
  const title =
    titles.find(
      (t) => !t.hasCut && t.lines.length * t.size * 1.2 <= TITLE_HEIGHT,
    ) ?? titles.at(-1)!
  ctx.font = display(title.size)
  ctx.fillStyle = color('--color-shell')
  for (const line of title.lines) {
    y += title.size * 1.2
    ctx.fillText(line, MARGIN, y)
  }
  ctx.font = mono
  ctx.fillStyle = color('--color-muted')
  ctx.fillText(deck.total, MARGIN, y + 50)
  ctx.fillText(deck.site, MARGIN, height - MARGIN)

  const x = MARGIN * 2 + SIDE
  const area = {
    x,
    y: MARGIN,
    width: width - x - MARGIN,
    height: height - MARGIN * 2,
  }
  if (deck.lines.length)
    for (const [i, box] of cardGrid(deck.lines.length, area).entries()) {
      const { card, count } = deck.lines[i]!
      drawCard(box, card, images[i]!)
      drawCopies(box, count)
    }

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No picture'))),
      'image/jpeg',
      0.92,
    ),
  )
}
