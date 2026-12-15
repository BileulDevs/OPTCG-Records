import { describe, expect, it } from 'vitest'
import { ProductsSchema } from '../../shared/schemas/product'

describe('ProductsSchema', () => {
  const product = {
    slug: 'dp01',
    name: 'Double Pack Set Vol.1 [DP-01]',
    kind: 'DOUBLE_PACK',
    contents: '2 boosters OP-04',
    sets: ['OP-04'],
    sourceUrl: 'https://en.onepiece-cardgame.com/products/other/dp01.php',
  }

  it('rejects a duplicate slug, a product without set and a bad slug', () => {
    expect(ProductsSchema.safeParse([product]).success).toBe(true)
    expect(ProductsSchema.safeParse([product, product]).success).toBe(false)
    expect(ProductsSchema.safeParse([{ ...product, sets: [] }]).success).toBe(
      false,
    )
    expect(
      ProductsSchema.safeParse([{ ...product, slug: '../dp01' }]).success,
    ).toBe(false)
  })
})
