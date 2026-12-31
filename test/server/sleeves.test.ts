import { fileURLToPath } from 'node:url'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { SleeveResponse } from '../../shared/schemas/sleeve'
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

const ENEL = {
  slug: 'sleeve033-enel',
  name: 'OFFICIAL CARD SLEEVES 14 – Enel',
  character: 'Enel',
  releasedAt: '2026-01-16',
  obtainedFrom: ['OFFICIAL CARD SLEEVES 14'],
  sourceUrl: 'https://en.onepiece-cardgame.com/products/sleeve033.html',
}
const ZORO = {
  slug: 'zoro',
  name: 'Zoro sleeves',
  character: 'Red ver. Roronoa Zoro ②',
  obtainedFrom: [],
}

const prisma = createTestClient()
beforeAll(async () => {
  await loadFixtures(prisma, {
    sleeves: [
      { slug: 'undated', name: 'Undated sleeves', obtainedFrom: [] },
      ENEL,
      ZORO,
      {
        slug: 'sleeve047-loki',
        name: 'OFFICIAL CARD SLEEVES 17 – Loki',
        releasedAt: '2026-12-18',
        obtainedFrom: [],
      },
    ],
  })
  // Other test files may have cached /api/sleeves before the sleeves existed.
  await fetch('/api/admin/cache', {
    method: 'DELETE',
    headers: { authorization: `Bearer ${TEST_ADMIN_TOKEN}` },
  })
})
afterAll(() => prisma.$disconnect())

describe('GET /api/sleeves', () => {
  it('lists the sleeves, newest first, undated last', async () => {
    const list = await $fetch<SleeveResponse[]>('/api/sleeves')
    expect(list.map((s) => s.slug)).toEqual([
      'sleeve047-loki',
      'sleeve033-enel',
      'undated',
      'zoro',
    ])
    expect(list[2]).toEqual({
      slug: 'undated',
      name: 'Undated sleeves',
      character: null,
      characters: [],
      releasedAt: null,
      obtainedFrom: [],
      sourceUrl: null,
      image: null,
      card: null,
    })
  })

  it('gives the highest print of the character', async () => {
    const list = await $fetch<SleeveResponse[]>('/api/sleeves')
    const { card } = list.find((s) => s.slug === ZORO.slug)!
    expect(card).toMatch(/^OP01-001/)
    expect(await $fetch(`/api/sleeves/${ZORO.slug}`)).toMatchObject({ card })
  })
})

describe('GET /api/sleeves/:slug', () => {
  it('returns one sleeve with its image', async () => {
    expect(await $fetch(`/api/sleeves/${ENEL.slug}`)).toEqual({
      ...ENEL,
      characters: [],
      image: '/images/sleeves/sleeve033-enel.webp',
      card: null,
    })
  })

  it('answers 404 for an unknown sleeve, 400 for a malformed slug', async () => {
    expect((await fetch('/api/sleeves/unknown')).status).toBe(404)
    expect((await fetch('/api/sleeves/Bad_Slug')).status).toBe(400)
  })
})

describe('sleeve images', () => {
  it('serves the art, and nothing outside the folder', async () => {
    const image = await fetch('/images/sleeves/sleeve033-enel.webp')
    expect(image.status).toBe(200)
    expect(image.headers.get('content-type')).toBe('image/webp')
    for (const file of ['sleeve033-enel.jpg', '..%2F.env', 'missing.webp']) {
      expect((await fetch(`/images/sleeves/${file}`)).status, file).toBe(404)
    }
  })
})
