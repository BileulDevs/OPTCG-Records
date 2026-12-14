// Cards the English list lacks altogether (a new number, not a print of a known one), entered
// by hand in data/extra-cards.json from TCGplayer. npm run normalize adds them to the parsed
// cards of their set, so they go through the same normalization and validation as the list.
import { z } from 'zod'
import { LANGUAGES, SPECIAL_RARITIES } from '../shared/card-values.ts'
import { EventCodeSchema, SetCodeSchema } from '../shared/schemas/card.ts'
import { parseEffects } from './effects.ts'

/** A card as parse.ts reads it from the list, without what is derived from its text. */
const ExtraCardSchema = z.object({
  code: z.string().regex(/^[A-Z]+\d*-\d+$/, 'expected a number like P-116'),
  name: z.string().min(1),
  type: z.string().min(1),
  rarity: z.string().min(1),
  colors: z.array(z.string().min(1)).min(1),
  cost: z.number().int().nullable(),
  life: z.number().int().nullable(),
  power: z.number().int().nullable(),
  counter: z.number().int().nullable(),
  attribute: z.array(z.string().min(1)),
  traits: z.array(z.string().min(1)),
  /** As the list writes it: no reminder text, one ability per line. */
  effectText: z.string().nullable(),
  trigger: z.string().nullable(),
  block: z.string().nullable(),
  set: SetCodeSchema,
  obtainedFrom: z.array(z.string().min(1)).min(1),
  artists: z.array(z.string().min(1)).default([]),
  /** Events the card is a prize or a pack of (data/events.json). */
  events: z.array(EventCodeSchema).default([]),
  /** null for a card whose image was filed by hand (data/images/cards/<lang>/). */
  imageUrl: z.url().nullable().default(null),
  sourceUrl: z.url(),
  /** Special rarities printed on it (WT100 for a ONE PIECE WORLD TOP 100 Leader). */
  specialRarities: z.array(z.enum(SPECIAL_RARITIES)).default([]),
  /** Language of its only release, for a card out only in Japan or China. */
  language: z.enum(LANGUAGES).default('EN'),
})

export type RawCard = Record<string, unknown>

export interface ExtraCardsResult {
  cards: RawCard[]
  /** One line per invalid entry; the normalization fails when there is any. */
  errors: string[]
}

/**
 * The cards of data/extra-cards.json as parsed cards, with their keywords and effects read
 * from their text. An entry is rejected when it is invalid, listed twice or a number the
 * list already has (`known`).
 */
export function extraCards(raw: unknown, known: Set<string>): ExtraCardsResult {
  if (!Array.isArray(raw)) {
    return { cards: [], errors: ['data/extra-cards.json must hold an array'] }
  }
  const seen = new Set(known)
  const cards: RawCard[] = []
  const errors: string[] = []
  raw.forEach((entry: unknown, index) => {
    const parsed = ExtraCardSchema.safeParse(entry)
    if (!parsed.success) {
      const issues = parsed.error.issues.map(
        (i) => `${i.path.join('.')} ${i.message}`,
      )
      errors.push(`entry ${index}: ${issues.join('; ')}`)
      return
    }
    const card = parsed.data
    if (seen.has(card.code)) {
      errors.push(`${card.code}: listed twice or already a card of the list`)
      return
    }
    seen.add(card.code)
    const { keywords, effects } = parseEffects(card.effectText)
    cards.push({
      ...card,
      artVariant: null,
      keywords,
      effects,
      // shortcut: TESTING as for data/extra-prints.json, while they are reviewed.
      specialRarities: [...card.specialRarities, 'TESTING'],
      source: 'MANUAL',
    })
  })
  return { cards, errors }
}
