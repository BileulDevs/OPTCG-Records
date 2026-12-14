// Test database helpers: a separate PostgreSQL database (TEST_DATABASE_URL) loaded with the
// small dataset of test/fixtures/, never the development database.
import 'dotenv/config'
import { fileURLToPath } from 'node:url'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../../server/generated/prisma/client'
import { type ImportPaths, importCards } from '../../scripts/import'
import type { ImportReport } from '../../scripts/import-report'

const fixture = (path: string): string =>
  fileURLToPath(new URL(`../fixtures/${path}`, import.meta.url))

/** The test dataset: a dozen real prints over five sets, one in an event (see docs/card-data.md). */
export const FIXTURE_PATHS: ImportPaths = {
  normalizedDir: fixture('normalized'),
  rejectsDir: fixture('rejects'),
  correctionsFile: fixture('corrections.json'),
  releasesFile: fixture('set-releases.json'),
  eventsFile: fixture('events.json'),
}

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

/** Empty the test database and import the test dataset into it. */
export async function loadFixtures(
  prisma: PrismaClient,
): Promise<ImportReport> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE "Card", "CardSet", "Event" RESTART IDENTITY CASCADE',
  )
  return importCards(prisma, FIXTURE_PATHS)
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
    NUXT_ADMIN_TOKEN: TEST_ADMIN_TOKEN,
    NUXT_RATE_LIMIT_MAX: '100000',
    NUXT_RATE_LIMIT_ADMIN_MAX: '100000',
    ...overrides,
  }
}
