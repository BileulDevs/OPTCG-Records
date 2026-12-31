import { fileURLToPath } from 'node:url'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { toCardData } from '../../shared/card-data'
import { CardInputSchema } from '../../shared/schemas/card'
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

const luffyDon = {
  code: 'OP01-DON01',
  artVariant: null,
  name: 'DON!! (Monkey.D.Luffy)',
  type: 'DON',
  rarity: 'STANDARD',
  colors: [],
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
  set: 'OP-01',
  obtainedFrom: [],
  sourceUrl: null,
}

const prisma = createTestClient()
beforeAll(async () => {
  await loadFixtures(prisma)
  const set = await prisma.cardSet.findUniqueOrThrow({
    where: { code: 'OP-01' },
  })
  await prisma.card.createMany({
    data: [
      luffyDon,
      { ...luffyDon, artVariant: 'p1', rarity: 'GOLD' },
      { ...luffyDon, artVariant: 'p2', language: 'JP' },
    ].map((card) => toCardData(CardInputSchema.parse(card), set.id)),
  })
  // Other test files may have cached the cards of the set.
  await fetch('/api/admin/cache', {
    method: 'DELETE',
    headers: { authorization: `Bearer ${TEST_ADMIN_TOKEN}` },
  })
})
// Leave the shared test database as the fixtures made it, for the next test files.
afterAll(async () => {
  await loadFixtures(prisma)
  await prisma.$disconnect()
})

describe('DON!! cards', () => {
  const ids = async (query: string) =>
    (await (await fetch(`/api/cards?${query}`)).json()).data.map(
      (c: { id: string }) => c.id,
    )

  it('come with the cards of their set', async () => {
    const set = await ids('set=OP-01&limit=50')
    expect(set).toEqual(
      expect.arrayContaining(['OP01-001', 'OP01-DON01', 'OP01-DON01_p1']),
    )
    expect(await ids('set=OP-01&type=DON')).toEqual([
      'OP01-DON01',
      'OP01-DON01_p1',
      'OP01-DON01_p2',
    ])
    expect(await ids('type=DON&rarity=GOLD')).toEqual(['OP01-DON01_p1'])
    expect(await ids('q=luffy&type=DON')).toEqual([
      'OP01-DON01',
      'OP01-DON01_p1',
      'OP01-DON01_p2',
    ])
  })

  it('keep every field, empty ones as null or []', async () => {
    const card = await (await fetch('/api/cards/OP01-DON01?variant=p1')).json()
    expect(card).toMatchObject({
      id: 'OP01-DON01_p1',
      type: 'DON',
      rarity: 'GOLD',
      colors: [],
      cost: null,
      power: null,
      effects: [],
      image: '/images/don/en/OP01-DON01_p1',
      variants: ['p1', 'p2'],
      prints: [
        {
          id: 'OP01-DON01',
          artVariant: null,
          rarity: 'STANDARD',
          language: 'EN',
        },
        {
          id: 'OP01-DON01_p1',
          artVariant: 'p1',
          rarity: 'GOLD',
          language: 'EN',
        },
        {
          id: 'OP01-DON01_p2',
          artVariant: 'p2',
          rarity: 'STANDARD',
          language: 'JP',
        },
      ],
    })
    expect(Object.keys(card)).toContain('counter')
  })

  it('show as DON!! on the site', async () => {
    const page = await (await fetch('/cards/OP01-DON01')).text()
    expect(page).toContain('DON!!')
    expect(page).toContain('Version')
    // The versions show the page's language first; the Japanese print is a language away.
    expect(page).toContain('aria-pressed="true">EN <span')
    expect(page).toContain('aria-pressed="false">JP <span')
    expect(page).toContain('src="/images/don/en/OP01-DON01"')
    // Its number is our own: Cardmarket would find nothing.
    expect(page).not.toContain('cardmarket.com')
  })

  it('have their images served as WebP', async () => {
    const image = await fetch('/images/don/en/OP01-DON01')
    expect(image.status).toBe(200)
    expect(image.headers.get('content-type')).toBe('image/webp')
    for (const path of [
      'en/OP01-DON02',
      'en/OP01-001',
      'jp/OP01-DON01',
      'en/..%2Fpackage.json',
      'OP01-DON01',
    ]) {
      expect((await fetch(`/images/don/${path}`)).status, path).toBe(404)
    }
  })
})
