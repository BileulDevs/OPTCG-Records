// What cannot be played: the official banlist, current and lifted entries (banlist.json of
// an export), and the block rotation.
import { z } from 'zod'
import type { BlockException, BlockRotation } from '../block-rotation.ts'
import { CardCodeSchema, type CardItem } from './card.ts'

export const RESTRICTION_KINDS = ['BANNED', 'RESTRICTED', 'PAIR'] as const

/**
 * One entry: a banned card, a restricted card (maxCopies), or a pair of cards that cannot
 * share a deck. Dates are the English (global) effective dates of the official notices.
 */
export const RestrictionInputSchema = z
  .object({
    kind: z.enum(RESTRICTION_KINDS),
    cardCodes: z.array(CardCodeSchema).min(1).max(2),
    maxCopies: z.number().int().min(0).max(3).optional(),
    effectiveFrom: z.iso.date(),
    liftedAt: z.iso.date().optional(),
    sourceUrl: z.url().optional(),
  })
  .superRefine((entry, ctx) => {
    const issue = (message: string) => ctx.addIssue({ code: 'custom', message })
    if ((entry.kind === 'PAIR') !== (entry.cardCodes.length === 2))
      issue('a PAIR has exactly two cards, other kinds one')
    if ((entry.kind === 'RESTRICTED') !== (entry.maxCopies !== undefined))
      issue('maxCopies is set for RESTRICTED entries only')
    if (entry.liftedAt && entry.liftedAt <= entry.effectiveFrom)
      issue('liftedAt must come after effectiveFrom')
  })

export const BanlistSchema = z.array(RestrictionInputSchema)

export type RestrictionInput = z.infer<typeof RestrictionInputSchema>

/** A card of a restriction, from its base print; name null for a number not in the base. */
export interface RestrictionCard {
  code: string
  name: string | null
  type: CardItem['type'] | null
  colors: CardItem['colors']
  /** Path of its image, "/images/cards/en/OP02-024.webp"; null for a number not in the base. */
  image: string | null
}

/** GET /api/restrictions/banlist: one entry, its cards described. */
export interface RestrictionResponse {
  kind: (typeof RESTRICTION_KINDS)[number]
  cards: RestrictionCard[]
  maxCopies: number | null
  /** "2026-11-27" */
  effectiveFrom: string
  /** Date it was lifted; null while in force. */
  liftedAt: string | null
  sourceUrl: string | null
}

/** GET /api/restrictions/blocks: the current Standard season, its blocks and the exempt cards, described. */
export interface RotationResponse extends Omit<BlockRotation, 'exceptions'> {
  exceptions: (RestrictionCard & Omit<BlockException, 'code'>)[]
}
