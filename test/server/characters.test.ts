import { fileURLToPath } from 'node:url'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { toCardData } from '../../shared/card-data'
import { CardInputSchema, type CardResponse } from '../../shared/schemas/card'
import type { CardListResponse } from '../../shared/schemas/card-list'
import type {
  CharacterItem,
  CharacterResponse,
} from '../../shared/schemas/character'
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

const EMPTY = {
  artVariant: null,
  cost: null,
  life: null,
  power: null,
  counter: null,
  attributes: [],
  traits: [],
  keywords: [],
  effects: [],
  trigger: null,
  effectText: null,
  block: null,
  sourceImageUrl: null,
  obtainedFrom: [],
  sourceUrl: null,
}
/** A card of two characters. */
const DUO = {
  ...EMPTY,
  code: 'OP01-120',
  name: 'Zoro & Luffy',
  type: 'Character',
  rarity: 'SEC',
  colors: ['Blue'],
  cost: 7,
  set: 'OP-01',
}
const ZORO_DON = {
  ...EMPTY,
  code: 'OP01-DON01',
  name: 'DON!! (Zoro)',
  type: 'DON',
  rarity: 'STANDARD',
  colors: [],
  set: 'OP-01',
}

const prisma = createTestClient()
const clearApiCache = () =>
  fetch('/api/admin/cache', {
    method: 'DELETE',
    headers: { authorization: `Bearer ${TEST_ADMIN_TOKEN}` },
  })
beforeAll(async () => {
  await loadFixtures(prisma, {
    sleeves: [
      {
        slug: 'zoro',
        name: 'Zoro sleeves',
        character: 'Green ver. Roronoa Zoro',
        releasedAt: '2024-01-01',
        obtainedFrom: [],
      },
      {
        slug: 'zoro-and-luffy',
        name: 'Zoro and Luffy sleeves',
        character: 'Luffy & Zoro',
        releasedAt: '2025-01-01',
        obtainedFrom: [],
      },
      { slug: 'plain', name: 'Plain sleeves', obtainedFrom: [] },
    ],
  })
  const set = await prisma.cardSet.findUniqueOrThrow({
    where: { code: 'OP-01' },
  })
  await prisma.card.createMany({
    data: [
      DUO,
      ZORO_DON,
      { ...ZORO_DON, artVariant: 'p1', rarity: 'GOLD' },
    ].map((card) => toCardData(CardInputSchema.parse(card), set.id)),
  })
  await clearApiCache()
})
// Leave the shared test database as the fixtures made it, for the next test files.
afterAll(async () => {
  await loadFixtures(prisma)
  await prisma.$disconnect()
})

const ZORO: CharacterItem = {
  slug: 'roronoa-zoro',
  name: 'Roronoa Zoro',
  otherNames: ['Zoro-Juurou'],
  cardCount: 3,
  uniqueCount: 2,
  donCount: 2,
  sleeveCount: 2,
  image: '/images/cards/en/OP01-001_p1.webp',
}

describe('GET /api/characters', () => {
  it('lists the characters by name, with what each one has', async () => {
    const list = await $fetch<CharacterItem[]>('/api/characters')
    expect(list.map((c) => [c.name, c.cardCount, c.uniqueCount])).toEqual([
      ['Edward Weevil', 3, 1],
      ['Kawamatsu', 1, 1],
      ['Monkey.D.Luffy', 2, 2],
      ['Otama', 2, 1],
      ['Roronoa Zoro', 3, 2],
    ])
    expect(list.at(-1)).toEqual(ZORO)
  })
})

describe('GET /api/characters/:name', () => {
  it('returns one character with its colors and its best cards', async () => {
    const zoro = await $fetch<CharacterResponse>('/api/characters/roronoa-zoro')
    expect(zoro).toEqual({
      ...ZORO,
      colors: [
        { color: 'Red', cardCount: 2 },
        { color: 'Blue', cardCount: 1 },
      ],
      firstReleasedAt: '2022-12-02',
      highlights: [
        {
          id: 'OP01-001_p1',
          code: 'OP01-001',
          artVariant: 'p1',
          name: 'Roronoa Zoro',
          type: 'Leader',
          language: 'EN',
          image: '/images/cards/en/OP01-001_p1.webp',
        },
        {
          id: 'OP01-120',
          code: 'OP01-120',
          artVariant: null,
          name: 'Zoro & Luffy',
          type: 'Character',
          language: 'EN',
          image: '/images/cards/en/OP01-120.webp',
        },
      ],
    })
  })

  it('knows a character by any of its names, and answers 404 for an unknown one', async () => {
    for (const name of ['zoro', 'Roronoa%20Zoro', 'Zoro-Juurou'])
      expect(await $fetch(`/api/characters/${name}`), name).toMatchObject(ZORO)
    const unknown = await fetch('/api/characters/nobody')
    expect(unknown.status).toBe(404)
    expect((await unknown.json()).error.message).toBe(
      'Character nobody not found',
    )
  })
})

describe('?character=', () => {
  const cards = async (query: string) =>
    (await $fetch<CardListResponse>(`/api/cards?${query}`)).data.map(
      (c) => c.id,
    )

  it('keeps the cards and the DON!! of a character, by its address or any of its names', async () => {
    const all = [
      'OP01-001',
      'OP01-001_p1',
      'OP01-120',
      'OP01-DON01',
      'OP01-DON01_p1',
    ]
    for (const name of ['roronoa-zoro', 'Roronoa%20Zoro', 'zoro'])
      expect(await cards(`character=${name}`), name).toEqual(all)
  })

  it('goes with the other filters', async () => {
    expect(await cards('character=zoro&type=DON')).toEqual([
      'OP01-DON01',
      'OP01-DON01_p1',
    ])
    expect(await cards('character=zoro&color=Blue')).toEqual(['OP01-120'])
  })

  it('takes several characters, and finds nothing for an unknown one', async () => {
    expect(await cards('character=luffy,otama')).toEqual([
      'OP01-006',
      'OP01-006_r1',
      'OP01-120',
      'P-001',
    ])
    expect(await cards('character=nobody')).toEqual([])
    expect(await cards('character=nobody,otama')).toHaveLength(2)
  })

  it('keeps the sleeves of a character, newest first', async () => {
    const sleeves = async (query: string) =>
      (await $fetch<SleeveResponse[]>(`/api/sleeves${query}`)).map(
        (s) => s.slug,
      )
    expect(await sleeves('?character=zoro')).toEqual(['zoro-and-luffy', 'zoro'])
    expect(await sleeves('?character=monkey-d-luffy')).toEqual([
      'zoro-and-luffy',
    ])
    expect(await sleeves('?character=nobody')).toEqual([])
    expect(await sleeves('')).toHaveLength(3)
  })
})

describe('the characters of a card and of a sleeve', () => {
  const zoro = { slug: 'roronoa-zoro', name: 'Roronoa Zoro' }
  const luffy = { slug: 'monkey-d-luffy', name: 'Monkey.D.Luffy' }

  it('come with it', async () => {
    const of = async (path: string) =>
      (await $fetch<CardResponse | SleeveResponse>(path)).characters
    expect(await of('/api/cards/OP01-120')).toEqual([luffy, zoro])
    expect(await of('/api/cards/OP01-DON01')).toEqual([zoro])
    expect(await of('/api/cards/OP02-024')).toEqual([])
    expect(await of('/api/sleeves/zoro-and-luffy')).toEqual([luffy, zoro])
    expect(await of('/api/sleeves/plain')).toEqual([])
  })
})

describe('the pages', () => {
  const html = (path: string) => $fetch<string>(path, { responseType: 'text' })
  const NOINDEX = '<meta name="robots" content="noindex, follow">'

  it('gives a character its title, its description and its address', async () => {
    const page = await html('/characters/roronoa-zoro')
    expect(page).toContain(
      '<title>Roronoa Zoro: ONE PIECE Card Game Cards · Test site</title>',
    )
    expect(page).toContain('2 cards · 3 versions · 2 DON!! · 2 sleeves')
    expect(page).toContain(
      '<link rel="canonical" href="http://site.test/characters/roronoa-zoro">',
    )
    expect(page).not.toContain(NOINDEX)
  })

  it('lists every character from A to Z at an address of its own', async () => {
    const page = await html('/characters/a-z')
    expect(page).toContain(
      '<title>ONE PIECE Card Game Characters from A to Z · Test site</title>',
    )
    expect(page).toContain(
      '<link rel="canonical" href="http://site.test/characters/a-z">',
    )
    for (const letter of ['E', 'K', 'M', 'O', 'R'])
      expect(page, letter).toContain(`id="letter-${letter}"`)
    expect(await html('/characters')).not.toContain('id="letter-')
  })

  it('leads every other name to that address', async () => {
    const response = await fetch('/characters/zoro?page=2', {
      redirect: 'manual',
    })
    expect(response.status).toBe(301)
    expect(response.headers.get('location')).toBe(
      '/characters/roronoa-zoro?page=2',
    )
    expect((await fetch('/characters/nobody')).status).toBe(404)
  })

  it('keeps a character with a single card out of the search engines', async () => {
    expect(await html('/characters/otama')).toContain(NOINDEX)
    const sitemap = await html('/sitemap.xml')
    expect(sitemap).toContain('/characters/roronoa-zoro</loc>')
    expect(sitemap).not.toContain('/characters/otama')
  })
})
