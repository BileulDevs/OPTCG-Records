import { fileURLToPath } from 'node:url'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createTestClient, loadFixtures, serverEnv } from '../db/helpers'

await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  env: serverEnv({
    NUXT_RATE_LIMIT_MAX: '3',
    NUXT_RATE_LIMIT_TRUST_PROXY: 'true',
  }),
})

const prisma = createTestClient()
beforeAll(() => loadFixtures(prisma))
afterAll(() => prisma.$disconnect())

const from = (ip: string) => ({ headers: { 'x-forwarded-for': ip } })

describe('rate limiting behind a proxy', () => {
  it('limits the API by the address the proxy gives', async () => {
    for (let i = 0; i < 3; i++) {
      expect((await fetch('/api/sets', from('203.0.113.7'))).status).toBe(200)
    }
    expect((await fetch('/api/sets', from('203.0.113.7'))).status).toBe(429)
    expect((await fetch('/api/sets', from('203.0.113.8'))).status).toBe(200)
  })

  it('does not count the calls made to render a page', async () => {
    for (let i = 0; i < 6; i++) {
      const page = await fetch('/cards/OP01-001', from('203.0.113.9'))
      expect(page.status).toBe(200)
    }
    const api = await fetch('/api/sets', from('203.0.113.9'))
    expect(api.headers.get('ratelimit-remaining')).toBe('2')
  })
})
