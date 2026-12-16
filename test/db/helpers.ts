// Test database helpers: a separate PostgreSQL database (TEST_DATABASE_URL) loaded with the
// small dataset of test/fixtures/, never the development database.
import 'dotenv/config'
import { fileURLToPath } from 'node:url'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../../server/generated/prisma/client'
import { readExport, restore, type SeedData } from '../../scripts/seed-data'

const fixture = (path: string): string =>
  fileURLToPath(new URL(`../fixtures/${path}`, import.meta.url))

/** The test dataset, an export of a dozen real prints over five sets, one in an event (see docs/card-data.md). */
export const FIXTURE_DIR = fixture('seed')

/** TEST_DATABASE_URL, checked so a test can never wipe the development database. */
export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error('TEST_DATABASE_URL is not set (see .env.example)')
  if (url === process.env.DATABASE_URL) {
    throw new Error('TEST_DATABASE_URL must not be the DATABASE_URL database')
  }
  return url
}

export function createTestClient(): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString: testDatabaseUrl() }),
  })
}

/** Replace the test database with the test dataset, plus the tables a test gives. */
export async function loadFixtures(
  prisma: PrismaClient,
  extra: Partial<SeedData> = {},
): Promise<void> {
  await restore(prisma, { ...(await readExport(FIXTURE_DIR)), ...extra })
}

/** Admin token of the server in server tests (a test value, not a secret). */
export const TEST_ADMIN_TOKEN = 'test-admin-token'

/** Environment of the Nuxt server in server tests: the test database and images, no rate limit. */
export function serverEnv(
  overrides: Record<string, string> = {},
): Record<string, string> {
  return {
    DATABASE_URL: testDatabaseUrl(),
    NUXT_IMAGES_DIR: fixture('images'),
    NUXT_DON_IMAGES_DIR: fixture('images-don'),
    NUXT_SET_IMAGES_DIR: fixture('images-sets'),
    NUXT_EVENT_IMAGES_DIR: fixture('images-events'),
    NUXT_PRODUCT_IMAGES_DIR: fixture('images-products'),
    NUXT_SLEEVE_IMAGES_DIR: fixture('images-sleeves'),
    NUXT_PUBLIC_SITE_NAME: 'Test site',
    NUXT_PUBLIC_SITE_URL: 'http://site.test',
    NUXT_ADMIN_TOKEN: TEST_ADMIN_TOKEN,
    NUXT_RATE_LIMIT_MAX: '100000',
    NUXT_RATE_LIMIT_ADMIN_MAX: '100000',
    ...overrides,
  }
}
