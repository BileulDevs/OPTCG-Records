// Card sleeves, for the sleeve simulator (sleeves.json of an export).
import { z } from 'zod'
import type { CharacterLink } from './card.ts'

/** "sleeve-15-enel": a sleeve's id here, and its image file name ("<slug>.webp"). */
export const SleeveSlugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)

export const SleeveInputSchema = z.object({
  slug: SleeveSlugSchema,
  name: z.string().min(1),
  /** Who or what the art shows: "Enel", "Alabasta"; left out for a plain sleeve. */
  character: z.string().min(1).optional(),
  releasedAt: z.iso.date().optional(),
  /** Where it comes from: the sleeve product, a starter deck, an event… */
  obtainedFrom: z.array(z.string().min(1)),
  sourceUrl: z.url({ protocol: /^https$/ }).optional(),
})

export const SleevesSchema = z
  .array(SleeveInputSchema)
  .refine(
    (list) => new Set(list.map((s) => s.slug)).size === list.length,
    'every slug must be unique',
  )

export type SleeveInput = z.infer<typeof SleeveInputSchema>

/** GET /api/sleeves and /api/sleeves/:slug: one sleeve. */
export interface SleeveResponse {
  slug: string
  name: string
  /** Who or what the art shows: "Enel", "Alabasta"; null for a plain sleeve. */
  character: string | null
  /** The characters it shows, each with a page; none for a crew, a fruit or a pattern. */
  characters: CharacterLink[]
  /** "2025-05-30"; null if unknown. */
  releasedAt: string | null
  obtainedFrom: string[]
  sourceUrl: string | null
  /** Path of the art, "/images/sleeves/sleeve-15-enel.webp"; null if the file is missing. */
  image: string | null
  /** Id of the highest print of its character, "OP15-118_p2"; null if no card has that name. */
  card: string | null
}
