import { fileURLToPath } from 'node:url'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { SetResponse } from '../../shared/schemas/card'
import type { ProductResponse } from '../../shared/schemas/product'
import {
  createTestClient,
  loadFixtures,
  serverEnv,
  TEST_ADMIN_TOKEN,
} from '../db/helpers'

await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  env: serverEnv(),
})

const prisma = createTestClient()
beforeAll(async () => {
  await loadFixtures(prisma, {
    products: [
      {
        slug: 'dp01',
        name: 'Double Pack Set Vol.1 [DP-01]',
        kind: 'DOUBLE_PACK',
        releasedAt: '2023-09-22',
        price: 'USD 9.99',
        contents: '2 boosters OP-02, 1 carte DON!!',
        sets: ['OP-02'],
        sourceUrl: 'https://en.onepiece-cardgame.com/products/other/dp01.php',
      },
      {
        slug: 'treasure-boosters-set',
        name: 'Treasure Boosters Set',
        kind: 'BOOSTER_SET',
        releasedAt: '2024-08-30',
        contents: '4 boosters parmi OP-01 et OP-02, 1 carte promo',
        sets: ['OP-01', 'OP-02'],
        sourceUrl:
          'https://en.onepiece-cardgame.com/products/boosters/treasure-boosters-set.php',
      },
    ],
  })
  // Other test files may have cached /api/sets before the products existed.
  await fetch('/api/admin/cache', {
    method: 'DELETE',
    headers: { authorization: `Bearer ${TEST_ADMIN_TOKEN}` },
  })
})
afterAll(() => prisma.$disconnect())

describe('GET /api/sets/:code/products', () => {
  it('lists the products holding packs of the set, newest first', async () => {
    const list = await $fetch<ProductResponse[]>('/api/sets/OP-02/products')
    expect(list.map((p) => p.slug)).toEqual(['treasure-boosters-set', 'dp01'])
    expect(list[1]).toEqual({
      slug: 'dp01',
      name: 'Double Pack Set Vol.1 [DP-01]',
      kind: 'DOUBLE_PACK',
      releasedAt: '2023-09-22',
      price: 'USD 9.99',
      contents: '2 boosters OP-02, 1 carte DON!!',
      sets: ['OP-02'],
      sourceUrl: 'https://en.onepiece-cardgame.com/products/other/dp01.php',
      image: '/images/products/dp01.webp',
    })
    expect(list[0]).toMatchObject({ sets: ['OP-01', 'OP-02'], image: null })
  })

  it('answers an empty list for a set without products, 404 for an unknown set', async () => {
    expect(await $fetch('/api/sets/ST-11/products')).toEqual([])
    expect((await fetch('/api/sets/OP-99/products')).status).toBe(404)
  })

  it('counts the products of each set', async () => {
    const sets = await $fetch<SetResponse[]>('/api/sets')
    const count = (code: string) =>
      sets.find((s) => s.code === code)?.productCount
    expect([count('OP-01'), count('OP-02'), count('ST-11')]).toEqual([1, 2, 0])
  })
})

describe('sitemap', () => {
  it('lists the products tab of the sets that have products only', async () => {
    const xml = await $fetch<string>('/sitemap.xml', { responseType: 'text' })
    expect(xml).toMatch(/<loc>http:\/\/[^<]+\/sets\/OP-02\/products<\/loc>/)
    expect(xml).not.toMatch(/\/sets\/ST-11\/products/)
  })
})

describe('product images', () => {
  it('serves a downloaded image, and nothing outside the folder', async () => {
    const image = await fetch('/images/products/dp01.webp')
    expect(image.status).toBe(200)
    expect(image.headers.get('content-type')).toBe('image/webp')
    for (const file of ['dp01.jpg', '..%2F.env', 'missing.webp']) {
      expect((await fetch(`/images/products/${file}`)).status).toBe(404)
    }
  })
})
