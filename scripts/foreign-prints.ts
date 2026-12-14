// Prints the English list lacks, entered in two versioned files:
// - data/foreign-prints.json: prints of the French, Japanese and Chinese sites (TRs, event prizes);
// - data/extra-prints.json: English prints out of the list (promos, event cards, decks…),
//   taken from TCGplayer with their illustrators.
// Each entry gives only what tells the print apart; the rest (name, effect, stats…) is copied
// from the base print of its number, so a correction of the card applies to them too.
import { z } from 'zod'
import { cardId } from '../shared/card-data.ts'
import { LANGUAGES } from '../shared/card-values.ts'
import {
  type CardInput,
  CardIdSchema,
  CardInputSchema,
  EventCodeSchema,
  SPECIAL_RARITIES,
} from '../shared/schemas/card.ts'

/** "OP06-118_p2-FR": number, variant and language, as on the site of that language. */
const FOREIGN_ID = /^(.+)_([pr]\d+-(FR|JP|CN))$/
/** "OP15-079_r1": number and variant, English like the list. */
const EXTRA_ID = /^(.+)_([pr]\d+)()$/

const PrintFields = {
  /** The rarity is the card's, from its base print. */
  specialRarities: z.array(z.enum(SPECIAL_RARITIES)),
  obtainedFrom: z.array(z.string().min(1)).min(1),
  // null for a print whose image was filed by hand (data/images/cards/<lang>/): never the
  // base print's, which the images script would download under this print's name.
  imageUrl: z.url().nullable().default(null),
  sourceUrl: z.url().nullable().default(null),
  /** Events the print is a prize of (data/events.json); never those of its base print. */
  events: z.array(EventCodeSchema).default([]),
}

const ForeignPrintSchema = z.object({
  ...PrintFields,
  id: CardIdSchema.regex(FOREIGN_ID, 'expected an id like OP06-118_p2-FR'),
})

const ExtraPrintSchema = z.object({
  ...PrintFields,
  id: CardIdSchema.regex(EXTRA_ID, 'expected an id like OP15-079_r1'),
  artists: z.array(z.string().min(1)).default([]),
  /** Language of its image when it has no English one (a Japanese or Chinese promo). */
  language: z.enum(LANGUAGES).default('EN'),
})

export interface ForeignPrintsResult {
  cards: CardInput[]
  /** One line per invalid entry; the normalization fails when there is any. */
  errors: string[]
}

/**
 * Cards of one of the files, built on the base print of their number found in the cards
 * already known. An entry is rejected when it is invalid, listed twice, already a print or
 * has no base print.
 */
function buildPrints(
  raw: unknown,
  known: CardInput[],
  schema: typeof ForeignPrintSchema | typeof ExtraPrintSchema,
  pattern: RegExp,
  file: string,
): ForeignPrintsResult {
  if (!Array.isArray(raw)) {
    return { cards: [], errors: [`data/${file} must hold an array`] }
  }
  const ids = new Set(known.map(cardId))
  const bases = new Map(
    known.filter((c) => c.artVariant === null).map((c) => [c.code, c]),
  )
  const cards: CardInput[] = []
  const errors: string[] = []
  raw.forEach((entry: unknown, index) => {
    const parsed = schema.safeParse(entry)
    if (!parsed.success) {
      const issues = parsed.error.issues.map(
        (i) => `${i.path.join('.')} ${i.message}`,
      )
      errors.push(`entry ${index}: ${issues.join('; ')}`)
      return
    }
    const { id, ...fields } = parsed.data
    const [, code, artVariant, language] = id.match(pattern)!
    const base = bases.get(code!)
    if (ids.has(id)) {
      errors.push(`${id}: listed twice or already a print of the list`)
    } else if (!base) {
      errors.push(`${id}: no base print ${code}`)
    } else {
      ids.add(id)
      cards.push(
        CardInputSchema.parse({
          ...base,
          artists: [],
          ...fields,
          artVariant,
          language: language || ('language' in fields ? fields.language : 'EN'),
          source: 'MANUAL',
        }),
      )
    }
  })
  return { cards, errors }
}

/** The cards of data/foreign-prints.json, built on the normalized sets. */
export function foreignPrints(
  raw: unknown,
  bySet: Map<string, CardInput[]>,
): ForeignPrintsResult {
  return buildPrints(
    raw,
    [...bySet.values()].flat(),
    ForeignPrintSchema,
    FOREIGN_ID,
    'foreign-prints.json',
  )
}

/** The cards of data/extra-prints.json, built on the normalized sets. */
export function extraPrints(
  raw: unknown,
  bySet: Map<string, CardInput[]>,
): ForeignPrintsResult {
  const result = buildPrints(
    raw,
    [...bySet.values()].flat(),
    ExtraPrintSchema,
    EXTRA_ID,
    'extra-prints.json',
  )
  // shortcut: TESTING (shared/card-values.ts) lets the catalog list these prints while they are
  // reviewed; remove it once the review is done.
  return {
    ...result,
    cards: result.cards.map((card) => ({
      ...card,
      specialRarities: [...card.specialRarities, 'TESTING'],
    })),
  }
}
