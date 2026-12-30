import { fileURLToPath } from 'node:url'
import { $fetch, fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type {
  RestrictionResponse,
  RotationResponse,
} from '../../shared/schemas/restrictions'
import { createTestClient, loadFixtures, serverEnv } from '../db/helpers'

await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  env: serverEnv(),
})

const prisma = createTestClient()
beforeAll(async () => {
  await loadFixtures(prisma, {
    banlist: [
      {
        kind: 'BANNED',
        cardCodes: ['OP02-024'],
        effectiveFrom: '2023-12-08',
        liftedAt: '2026-04-01',
        sourceUrl: 'https://en.onepiece-cardgame.com/topics/029.php',
      },
      { kind: 'BANNED', cardCodes: ['OP01-006'], effectiveFrom: '2024-06-21' },
      // A number the dataset does not have.
      { kind: 'BANNED', cardCodes: ['OP99-001'], effectiveFrom: '2024-01-01' },
      {
        kind: 'PAIR',
        cardCodes: ['OP01-001', 'ST11-005'],
        effectiveFrom: '2026-11-27',
      },
    ],
  })
  // A reprint as block X, which the dataset lacks.
  await prisma.card.updateMany({
    where: { code: 'OP01-006', artVariant: { not: null } },
    data: { block: 'X' },
  })
})
afterAll(() => prisma.$disconnect())

const banlist = () => $fetch<RestrictionResponse[]>('/api/restrictions/banlist')

describe('GET /api/restrictions/banlist', () => {
  it('lists the restrictions in force, newest first, then the lifted ones', async () => {
    const list = await banlist()
    expect(list.map((r) => [r.kind, r.cards.map((c) => c.code)])).toEqual([
      ['PAIR', ['OP01-001', 'ST11-005']],
      ['BANNED', ['OP01-006']],
      ['BANNED', ['OP99-001']],
      ['BANNED', ['OP02-024']],
    ])
  })

  it('gives each card its name, type and colors, from its base print', async () => {
    const [pair, banned, missing, lifted] = await banlist()
    expect(pair).toEqual({
      kind: 'PAIR',
      cards: [
        {
          code: 'OP01-001',
          name: 'Roronoa Zoro',
          type: 'Leader',
          colors: ['Red'],
          image: '/images/cards/en/OP01-001.webp',
        },
        expect.objectContaining({ code: 'ST11-005', type: 'Event' }),
      ],
      maxCopies: null,
      effectiveFrom: '2026-11-27',
      liftedAt: null,
      sourceUrl: null,
    })
    expect(banned!.liftedAt).toBeNull()
    expect(missing!.cards).toEqual([
      { code: 'OP99-001', name: null, type: null, colors: [], image: null },
    ])
    expect(lifted).toMatchObject({
      effectiveFrom: '2023-12-08',
      liftedAt: '2026-04-01',
      sourceUrl: 'https://en.onepiece-cardgame.com/topics/029.php',
    })
  })

  it('is cached like the rest of the API', async () => {
    const response = await fetch('/api/restrictions/banlist')
    expect(response.headers.get('cache-control')).toBe(
      'max-age=0, s-maxage=3600, stale-while-revalidate',
    )
  })
})

describe('GET /api/restrictions/blocks', () => {
  it('gives the current season and describes the exceptions', async () => {
    const { season, exceptions } = await $fetch<RotationResponse>(
      '/api/restrictions/blocks',
    )
    expect(season.blocks).toHaveLength(4)
    expect(exceptions).toEqual([
      expect.objectContaining({
        code: 'OP01-006',
        type: 'Character',
        image: '/images/cards/en/OP01-006.webp',
        block: '1',
        treatedAs: 'X',
      }),
    ])
  })

  it('shows the cards still legal on the page', async () => {
    const page = await $fetch<string>('/restrictions/blocks')
    expect(page).toContain('Still legal')
    expect(page).toContain('/cards/OP01-006')
  })
})
