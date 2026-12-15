// Products that package booster packs of existing sets (products.json of an export).
import { z } from 'zod'
import { SetCodeSchema } from './card.ts'

export const PRODUCT_KINDS = [
  'DOUBLE_PACK',
  'ILLUSTRATION_BOX',
  'TIN',
  'BOOSTER_SET',
] as const

export const ProductInputSchema = z.object({
  /** File name of the official page, "dp01", "ib-ex01": the product's id here. */
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name: z.string().min(1),
  kind: z.enum(PRODUCT_KINDS),
  releasedAt: z.iso.date().optional(),
  price: z.string().optional(),
  contents: z.string().min(1),
  sets: z.array(SetCodeSchema).min(1),
  sourceUrl: z.url({ protocol: /^https$/ }),
  /** Main image on the official page; not in an export (the image is in images/products). */
  imageUrl: z.url({ protocol: /^https$/ }).optional(),
})

export const ProductsSchema = z
  .array(ProductInputSchema)
  .refine(
    (list) => new Set(list.map((p) => p.slug)).size === list.length,
    'every slug must be unique',
  )

export type ProductInput = z.infer<typeof ProductInputSchema>

/** GET /api/sets/:code/products: a product holding packs of the set. */
export interface ProductResponse {
  slug: string
  name: string
  kind: (typeof PRODUCT_KINDS)[number]
  /** "2023-09-22"; null if unknown. */
  releasedAt: string | null
  price: string | null
  contents: string
  /** Every set it holds packs of, by code. */
  sets: string[]
  sourceUrl: string
  /** Path of the image, "/images/products/dp01.webp"; null if none was downloaded. */
  image: string | null
}
