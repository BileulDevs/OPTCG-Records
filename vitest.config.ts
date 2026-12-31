import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      // Pure functions (schemas, normalizers, scripts): fast, no Nuxt.
      {
        // Nuxt's #shared alias, for server utils tested without Nuxt.
        resolve: {
          alias: {
            '#shared': fileURLToPath(new URL('./shared', import.meta.url)),
          },
        },
        test: {
          name: 'unit',
          sequence: { groupOrder: 0 },
          include: ['test/unit/**/*.test.ts'],
          environment: 'node',
        },
      },
      // Database tests: the test dataset imported into TEST_DATABASE_URL.
      {
        test: {
          name: 'db',
          include: ['test/db/**/*.test.ts'],
          environment: 'node',
          globalSetup: ['test/db/setup.ts'],
          // One shared database: files and projects must not reset it under each other.
          sequence: { groupOrder: 1 },
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
      // API tests: build and boot the real Nuxt server on the test database, then call it over HTTP.
      {
        test: {
          name: 'server',
          // Each file reloads the shared test database.
          fileParallelism: false,
          sequence: { groupOrder: 2 },
          globalSetup: ['test/db/setup.ts'],
          include: ['test/server/**/*.test.ts'],
          environment: 'node',
          testTimeout: 60_000,
          hookTimeout: 120_000,
        },
      },
      // Smoke journeys in a real browser (Chromium via playwright-core), with an axe check per page.
      {
        test: {
          name: 'e2e',
          fileParallelism: false,
          sequence: { groupOrder: 3 },
          globalSetup: ['test/db/setup.ts'],
          include: ['test/e2e/**/*.test.ts'],
          environment: 'node',
          testTimeout: 60_000,
          hookTimeout: 180_000,
          // One second by default: too short for a page on the slower machines of the CI.
          expect: { poll: { timeout: 10_000 } },
        },
      },
    ],
  },
})
