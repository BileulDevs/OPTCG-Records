import { fileURLToPath } from 'node:url'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'
import { createTestClient, loadFixtures, serverEnv } from '../db/helpers'

// Before the server starts: its first answer about the sets is cached.
const prisma = createTestClient()
await loadFixtures(prisma)
await prisma.$disconnect()

// Low limits so the test can exceed them.
await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  env: serverEnv({
    NUXT_RATE_LIMIT_MAX: '3',
    NUXT_RATE_LIMIT_ADMIN_MAX: '2',
  }),
})

describe('rate limit', () => {
  it('counts down, then answers 429 with Retry-After', async () => {
    const remaining = []
    for (let i = 0; i < 3; i++) {
      const response = await fetch('/api/sets')
      expect(response.status).toBe(200)
      expect(response.headers.get('ratelimit-limit')).toBe('3')
      remaining.push(response.headers.get('ratelimit-remaining'))
    }
    expect(remaining).toEqual(['2', '1', '0'])

    const blocked = await fetch('/api/sets')
    expect(blocked.status).toBe(429)
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0)
    expect((await blocked.json()).error.code).toBe('RATE_LIMITED')
  })

  it('has a separate, stricter counter for /api/admin', async () => {
    const statuses = []
    for (let i = 0; i < 3; i++)
      statuses.push((await fetch('/api/admin/sets')).status)
    // Unauthenticated (401), and limited before the token check, which slows down guessing.
    expect(statuses).toEqual([401, 401, 429])
  })

  it('limits the pictures of decks, drawn on each request, on a counter of their own', async () => {
    const draw = (path: string) => fetch(`/images/decklist.jpg${path}`)
    const drawn = await Promise.all(
      Array.from({ length: 20 }, (_, i) => draw(`?cards=${i}`)),
    )
    expect(new Set(drawn.map((r) => r.status))).toEqual(new Set([200]))

    for (const path of ['', '/', '?cards=OP01-001,P-001,OP01-006']) {
      const blocked = await draw(path)
      expect(blocked.status, path).toBe(429)
      expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0)
    }
    expect((await fetch('/images/cards/en/OP01-001.webp')).status).toBe(200)
  })

  it('does not limit the pages, nor the API calls made while rendering them', async () => {
    // The home page fetches /api/sets during SSR; the API quota (3, used up above) must
    // not block it.
    for (let i = 0; i < 3; i++) expect((await fetch('/')).status).toBe(200)
    const html = await (await fetch('/')).text()
    expect(html).toMatch(/<dt[^>]*>Cards<\/dt>/)
    // "…" would mean the stats call failed.
    expect(html).not.toContain('>…<')
  })
})
