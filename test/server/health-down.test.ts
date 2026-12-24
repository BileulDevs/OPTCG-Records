import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import { afterAll, describe, expect, it, vi } from 'vitest'
import { serverEnv } from '../db/helpers'

const LOG_DIR = await mkdtemp(join(tmpdir(), 'optcg-logs-'))
afterAll(() => rm(LOG_DIR, { recursive: true, force: true }))

// A database URL nothing listens on: the health check must report it.
await setup({
  rootDir: fileURLToPath(new URL('../..', import.meta.url)),
  env: serverEnv({
    DATABASE_URL: 'postgresql://punk:punk@127.0.0.1:1/unreachable',
    LOG_DIR,
  }),
})

describe('GET /api/health without a database', () => {
  it('answers 503 without the cause', async () => {
    const response = await fetch('/api/health')
    expect(response.status).toBe(503)
    const text = await response.text()
    expect(JSON.parse(text)).toEqual({
      status: 'error',
      database: 'unreachable',
    })
    expect(text).not.toMatch(/127\.0\.0\.1|punk|ECONNREFUSED/)
  })
})

describe('pages without a database', () => {
  // A failed fetch is not a missing card: a 404 would make search engines drop the page.
  it.each(['/cards/OP01-001', '/sets/OP-01'])(
    '%s answers 5xx, not the not-found page',
    async (path) => {
      const response = await fetch(path)
      expect(response.status).toBeGreaterThanOrEqual(500)
      expect(await response.text()).not.toMatch(/Card not found|Set not found/)
    },
  )
})

describe('app.log', () => {
  const entries = async () =>
    (await readFile(join(LOG_DIR, 'app.log'), 'utf8'))
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as Record<string, unknown>)

  it('holds the cause and the route of a failed API call', async () => {
    expect((await fetch('/api/sets?probe=1')).status).toBe(500)
    await vi.waitFor(async () =>
      expect(await entries()).toContainEqual(
        expect.objectContaining({
          level: 'error',
          method: 'GET',
          path: '/api/sets?probe=1',
          status: 500,
          message: expect.any(String),
          stack: expect.stringContaining('\n    at '),
          timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/),
        }),
      ),
    )
  })

  it('holds each failure once, always with a message', async () => {
    await fetch('/api/events?probe=2')
    await fetch('/cards/OP01-001')
    await vi.waitFor(async () =>
      expect((await entries()).some((e) => e.path === '/cards/OP01-001')).toBe(
        true,
      ),
    )
    const all = await entries()
    expect(all.filter((e) => e.path === '/api/events?probe=2')).toHaveLength(1)
    for (const { message } of all) expect(message).toMatch(/^(?!\[object).+/)
  })

  it('warns of a refused admin call, without its token', async () => {
    await fetch(`/api/admin/cache?${'x'.repeat(5000)}`, {
      method: 'DELETE',
      headers: { authorization: 'Bearer wrong-token' },
    })
    await vi.waitFor(async () =>
      expect(await entries()).toContainEqual(
        expect.objectContaining({ level: 'warn', status: 401 }),
      ),
    )
    expect(JSON.stringify(await entries())).not.toContain('wrong-token')
    expect(JSON.stringify(await entries())).not.toContain('x'.repeat(400))
  })

  it('reports the lost database once, and no missing page', async () => {
    await fetch('/api/health')
    await fetch('/api/health')
    await fetch('/api/nope')
    const all = await entries()
    expect(
      all.filter((e) => String(e.message).startsWith('Database unreachable')),
    ).toHaveLength(1)
    expect(all.some((e) => e.path === '/api/nope')).toBe(false)
  })
})
