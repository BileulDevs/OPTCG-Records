// Single validation schema for a card: used by the data scripts before writing to the
// database. The closed lists of values are in shared/card-values.ts.
import { z } from 'zod'
import type { EventState } from '../event-state.ts'
import {
  ATTRIBUTES,
  CARD_TYPES,
  COLORS,
  DON_RARITIES,
  KEYWORDS,
  LANGUAGES,
  type Language,
  PRINT_ID,
  RARITIES,
  SPECIAL_RARITIES,
  TIMINGS,
} from '../card-values.ts'

export * from '../card-values.ts'

const text = z.string().trim().min(1)
const amount = z.int().min(0).nullable()

export const EffectSchema = z.strictObject({
  /** "passive" when the ability has no trigger tag (continuous, or a trigger written in prose). */
  timing: z.enum(TIMINGS),
  don: z.int().min(1).optional(),
  turn: z.enum(['yours', 'opponents']).optional(),
  oncePerTurn: z.literal(true).optional(),
  text,
})

/** "OP01-001", "P-001", or "OP17-DON01" for a DON!! card, which has no official number. */
export const CardCodeSchema = z
  .string()
  .regex(
    /^[A-Z]+\d*-(\d{3,4}|DON\d{2,3})$/,
    'expected a card code like OP01-001, P-001 or OP17-DON01',
  )

export const SetCodeSchema = z
  .string()
  .regex(
    /^([A-Z]+-\d{2}|P|TR|WT100)$/,
    'expected a set code like OP-01, P, TR or WT100',
  )

/** Event code: a championship season ("CS-2024", "CS-25-26") or a
 *  tournament series ("SP", "AT"). */
export const EventCodeSchema = z
  .string()
  .regex(
    /^[A-Z]+(-[A-Z0-9]+)*$/,
    'expected an event code like CS-2024, CS-25-26 or TP',
  )

/** Print id: "OP01-001", "OP01-001_p1", "OP17-DON01_p1". */
export const CardIdSchema = z
  .string()
  .regex(PRINT_ID, 'expected a print id like OP01-001 or OP01-001_p1')

/**
 * Official id suffix: "p1" alternate art, "r1" reprint; "p2-FR" for a print of another
 * language, numbered as on the site of that language.
 */
export const ArtVariantSchema = z
  .string()
  .regex(/^[pr]\d+(-(FR|JP|CN))?$/, 'expected a variant like p1, r1 or p2-FR')

/** What a card has only to be played: null on a DON!! or a trophy card. */
const STAT_FIELDS = [
  'cost',
  'life',
  'power',
  'counter',
  'trigger',
  'block',
] as const

/**
 * A DON!! card: a DON-numbered code, a DON!! version as rarity, its printed text
 * ("Your Turn +1000", in effectText and effects) and nothing else to play with (no color,
 * stat, attribute, trait, keyword, trigger or block). Every field still exists, null or
 * empty, so all cards share one shape.
 */
function donRules(
  card: {
    code: string
    rarity: string
    colors: unknown[]
    attributes: unknown[]
    traits: unknown[]
    keywords: unknown[]
    specialRarities: unknown[]
  } & Record<
    'cost' | 'life' | 'power' | 'counter' | 'trigger' | 'block',
    unknown
  >,
  issue: (path: string, message: string) => void,
): void {
  if (!card.code.includes('-DON')) {
    issue('code', 'a DON!! card has a code like OP17-DON01')
  }
  if (!(DON_RARITIES as readonly string[]).includes(card.rarity)) {
    issue('rarity', `a DON!! card has a version: ${DON_RARITIES.join(', ')}`)
  }
  for (const field of STAT_FIELDS) {
    if (card[field] !== null) issue(field, `a DON!! card has no ${field}`)
  }
  for (const field of [
    'colors',
    'attributes',
    'traits',
    'keywords',
    'specialRarities',
  ] as const) {
    if (card[field].length > 0) issue(field, `a DON!! card has no ${field}`)
  }
}

export const CardInputSchema = z
  .strictObject({
    // In this order in the API and the data files: which print, the card, its text, the
    // print itself, where the data comes from.
    code: CardCodeSchema,
    /** null for the base print. */
    artVariant: ArtVariantSchema.nullable(),
    set: SetCodeSchema,
    /** Language printed on the card; EN when omitted (the official list is English). */
    language: z.enum(LANGUAGES).default('EN'),
    name: text,
    type: z.enum(CARD_TYPES),
    /** At least one, except for a DON!! card, which has none. */
    colors: z.array(z.enum(COLORS)),
    cost: amount,
    life: amount,
    power: amount,
    counter: amount,
    attributes: z.array(z.enum(ATTRIBUTES)),
    traits: z.array(text),
    effectText: text.nullable(),
    effects: z.array(EffectSchema),
    keywords: z.array(z.enum(KEYWORDS)),
    trigger: text.nullable(),
    /**
     * Rarity of the card (an SP print of an SR card is an SR), the version of a DON!! card, or
     * TROPHY for a trophy card (type Trophy), which has no other.
     */
    rarity: z.enum([...RARITIES, ...DON_RARITIES, 'TROPHY']),
    /** SP, TR, MANGA on top of the card's rarity (SR / SP), in SPECIAL_RARITIES order. */
    specialRarities: z
      .array(z.enum(SPECIAL_RARITIES))
      .default([])
      .refine(
        (a) =>
          a.every(
            (r, i) =>
              i === 0 ||
              SPECIAL_RARITIES.indexOf(a[i - 1]!) < SPECIAL_RARITIES.indexOf(r),
          ),
        `no duplicates, in the order ${SPECIAL_RARITIES.join(', ')}`,
      ),
    /** Block icon as printed: "1"…"9", or "X". */
    block: z
      .string()
      .regex(/^([1-9]|X)$/)
      .nullable(),
    /** Illustrators credited on the print, in printed order; empty until known. */
    artists: z.array(text).default([]),
    obtainedFrom: z.array(text),
    /** Events the print is a prize or a pack of, by code; most have none. */
    events: z.array(EventCodeSchema).default([]),
    /** Where the card is on the official list; null for a card entered by hand that it lacks. */
    sourceUrl: z.url({ protocol: /^https$/ }).nullable(),
    sourceImageUrl: z.url({ protocol: /^https$/ }).nullable(),
  })
  .superRefine((card, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [path], message })

    if (card.type === 'DON') {
      donRules(card, issue)
      return
    }
    // A trophy card is not played: no rarity but TROPHY, no stat, no trigger, no block.
    if (card.type === 'Trophy') {
      if (card.rarity !== 'TROPHY') issue('rarity', 'a trophy card is TROPHY')
      for (const field of STAT_FIELDS) {
        if (card[field] !== null) issue(field, `a trophy card has no ${field}`)
      }
      return
    }
    if (!(RARITIES as readonly string[]).includes(card.rarity)) {
      issue('rarity', `${card.rarity} is not a card rarity`)
    }
    if (card.colors.length === 0) issue('colors', 'a card has a color')
    if (card.type === 'Leader') {
      if (card.life === null) issue('life', 'a Leader has life')
      if (card.cost !== null) issue('cost', 'a Leader has no cost')
    } else {
      if (card.life !== null) issue('life', 'only a Leader has life')
      if (card.cost === null) issue('cost', `${card.type} cards have a cost`)
    }
    if (
      (card.type === 'Event' || card.type === 'Stage') &&
      card.power !== null
    ) {
      issue('power', `${card.type} cards have no power`)
    }
    if (
      card.effectText === null &&
      (card.effects.length > 0 || card.keywords.length > 0)
    ) {
      issue('effectText', 'effects and keywords need the official effect text')
    }
  })

export type CardInput = z.infer<typeof CardInputSchema>
export type Effect = z.infer<typeof EffectSchema>
export type Timing = Effect['timing']

/** A print as the API returns it. */
export type CardItem = CardInput & {
  /** Official print id: "OP01-001", "OP01-001_p1". */
  id: string
  /**
   * When it came out, the earliest of its products: a day, "2022-12-02", or its month alone,
   * "2023-02"; null if unknown.
   */
  releasedAt: string | null
  /** Path of its image on this site, in its language: "/images/cards/en/OP01-001.webp". */
  image: string
}

/** A character, by its address and its name: "monkey-d-luffy", "Monkey.D.Luffy". */
export interface CharacterLink {
  slug: string
  name: string
}

/** GET /api/cards/:code: one print, with the variants of the same card number. */
export type CardResponse = CardItem & {
  /** Variants of this card number, base print excluded: ["p1", "p2", "r1"]. */
  variants: string[]
  /** The characters it shows, each with a page: several on "Ace & Newgate", none on most events. */
  characters: CharacterLink[]
  /**
   * Every print of this card number, base first, with what tells them apart and the
   * languages it has an image in (data/images/cards/<lang>/), each with its path.
   */
  prints: (Pick<
    CardItem,
    'id' | 'artVariant' | 'rarity' | 'specialRarities' | 'language' | 'image'
  > & {
    imageLanguages: Language[]
    images: Partial<Record<Language, string>>
  })[]
}

/** A set entered by hand. */
export const SetInputSchema = z.strictObject({
  code: SetCodeSchema,
  /** Product name; null if unknown. */
  name: z.string().trim().min(1).max(200).nullable(),
})

/** An event as the API returns it: GET /api/events and /api/events/:code. */
export interface EventResponse {
  /** "CS-2024", "CS-25-26". */
  code: string
  /** A championship or tournament series, or promotion cards sold in boxes. */
  kind: 'TOURNAMENT' | 'PRODUCT'
  /** As the official sets are named: "Championship -25-26 Season 1-". */
  name: string
  /** First and last day, "2026-08-01", both included; null while unknown. */
  startDate: string | null
  endDate: string | null
  /** Computed from the dates on the day of the request; null while a date is unknown. */
  state: EventState | null
  /** Where it takes place; null for a season played in many places. */
  location: string | null
  /** Prints that are prizes or packs of the event, variants included. */
  cardCount: number
  /** Official poster, "/images/events/CS-2024.webp"; null if not downloaded. */
  image: string | null
  /**
   * Its packs, shown as tabs on its page, with their prints; empty when shown as one list.
   * A stage of the event (a season, an anniversary) has its own dates and state; null otherwise.
   */
  packs: {
    name: string
    /** The "obtainedFrom" values of its prints: "English Version 3rd Anniversary Set". */
    from: string[]
    cardCount: number
    image: string | null
    startDate: string | null
    endDate: string | null
    /** Release day of a pack that is a product, or its month alone ("2024-06"); null otherwise. */
    releasedAt: string | null
    state: EventState | null
  }[]
}

/** A set as the API returns it: GET /api/sets and /api/sets/:code. */
export interface SetResponse {
  code: string
  /** Product name on the official list; null if unknown. */
  name: string | null
  /** Number of prints of the set's card numbers, variants included. */
  cardCount: number
  /**
   * Prints that came out in the set, those of other card numbers included, without the promos
   * and later reprints of its numbers (what ?includeReleased=true lists).
   */
  releasedCount: number
  /** Prints of cardCount and releasedCount together (what ?all=true lists). */
  allCount: number
  /** English release date, "2022-12-02"; null if unknown (promos). */
  releasedAt: string | null
  /** Product image of the set, "/images/sets/OP-01.webp" (a card image for the promos); null if none. */
  image: string | null
}
