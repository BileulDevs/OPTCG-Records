// Query and response of GET /api/cards: pagination, filters and sort.
import { z } from 'zod'
import {
  ArtVariantSchema,
  CardCodeSchema,
  CardIdSchema,
  ATTRIBUTES,
  CARD_TYPES,
  type CardItem,
  COLORS,
  DON_RARITIES,
  EventCodeSchema,
  KEYWORDS,
  RARITIES,
  SPECIAL_RARITIES,
  TIMINGS,
  DEFAULT_SORT,
  MAX_LIMIT,
  SetCodeSchema,
  SORT_FIELDS,
} from './card'
import { searchKey } from '../search'

export { MAX_LIMIT, SORT_FIELDS }

/** Query of a paginated list: ?page=1&limit=20, at most MAX_LIMIT per page. */
export const PaginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(20),
})

/**
 * "a,b" or a repeated parameter (?a=1&a=2) as a non-empty list. Free text (traits,
 * illustrators) is only split by repetition: a comma belongs to names such as
 * "Aidle Co., Ltd.".
 */
const list = <T extends z.ZodType>(item: T, { commas = true } = {}) =>
  z.preprocess(
    (value) =>
      value === undefined
        ? undefined
        : [value]
            .flat()
            .flatMap((v) => (commas ? String(v).split(',') : [String(v)]))
            .map((v) => v.trim())
            .filter(Boolean),
    z.array(item).min(1).max(MAX_LIMIT).optional(),
  )

const bound = z.coerce.number().int().min(0).optional()

export const CardListQuerySchema = PaginationSchema.extend({
  /** Search in the name, ignoring case, accents and punctuation, or the start of the id
   *  ("OP01-006", "op01"). */
  q: z
    .string()
    .max(100)
    .transform(searchKey)
    .pipe(z.string().min(1, 'expected letters or digits to search for'))
    .optional(),
  /** These prints only ("OP01-006,OP01-006_p1"). */
  id: list(CardIdSchema),
  /** Sets of the card number ("OP17-109_p1" is in OP-17). */
  set: list(SetCodeSchema),
  /** Prints of one of these events ("CS-2024"): the prizes and packs of a championship. */
  event: list(EventCodeSchema),
  /** true: set matches what came out in it (OP17-109_p1 in EB-05, not in OP-17). */
  includeReleased: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  type: list(z.enum(CARD_TYPES)),
  rarity: list(z.enum([...RARITIES, ...DON_RARITIES, ...SPECIAL_RARITIES])),
  color: list(z.enum(COLORS)),
  attribute: list(z.enum(ATTRIBUTES)),
  trait: list(z.string().min(1), { commas: false }),
  /** "any": a card with one of the traits is enough. */
  traitMatch: z.enum(['all', 'any']).default('all'),
  /** Cards that go with this Leader: its colors, and its traits or a card their texts look for. */
  suggestedFor: CardCodeSchema.optional(),
  /** Cards and DON!! of one of these characters, by address or name: "monkey-d-luffy", "Luffy". */
  character: list(z.string().min(1).max(100)),
  /** Cards by an illustrator whose name contains one of these texts, ignoring case. */
  artist: list(z.string().trim().min(1).max(100), { commas: false }),
  /** Cards with an effect of one of these timings ("onPlay"…); "trigger" includes [Trigger]. */
  timing: list(z.enum(TIMINGS)),
  keyword: list(z.enum(KEYWORDS)),
  costMin: bound,
  costMax: bound,
  powerMin: bound,
  powerMax: bound,
  /** "none": base prints only; "p1", "r1"…: that variant only. */
  variant: z.union([z.literal('none'), ArtVariantSchema]).optional(),
  sort: z.enum(SORT_FIELDS).default(DEFAULT_SORT),
  order: z.enum(['asc', 'desc']).default('asc'),
  /** The cards of this set (of their number) come first, then the others; each sorted alike. */
  firstSet: SetCodeSchema.optional(),
}).superRefine((query, ctx) => {
  for (const field of ['cost', 'power'] as const) {
    const min = query[`${field}Min`]
    const max = query[`${field}Max`]
    if (min !== undefined && max !== undefined && min > max) {
      ctx.addIssue({
        code: 'custom',
        path: [`${field}Min`],
        message: `${field}Min must not exceed ${field}Max`,
      })
    }
  }
})

export type CardListQuery = z.infer<typeof CardListQuerySchema>

/** GET /api/cards: one page of prints. */
export interface CardListResponse {
  data: CardItem[]
  meta: { page: number; limit: number; total: number }
}
