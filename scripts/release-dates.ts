// Give every print its release date again: after the migration that adds the dates, or a change
// of a card, a set or an event made straight in the database.
// Usage: npm run release-dates (PostgreSQL running, DATABASE_URL set)
import 'dotenv/config'
import { rm } from 'node:fs/promises'
import { prisma } from '../server/utils/prisma.ts'
import { DEV_API_CACHE } from './seed.ts'
import { updateReleaseDates } from './seed-data.ts'

const changed = await updateReleaseDates((sql, ...values) =>
  prisma.$queryRawUnsafe(sql, ...values),
)
await prisma.$disconnect()
await rm(DEV_API_CACHE, { recursive: true, force: true })
console.log(`${changed} release dates changed. The dev API cache was cleared.`)
