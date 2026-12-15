// Restore the database from an export of npm run export-all: migrations, then every table
// replaced by the export's, then its images copied into the server's image folders.
// Usage: npm run seed -- <export folder>   e.g. npm run seed -- data/exported-data/20261215
// (PostgreSQL running, DATABASE_URL set). The tables are emptied first: the database ends up
// as the export, in one transaction, so a failed seed leaves it as it was.
import 'dotenv/config'
import { spawnSync } from 'node:child_process'
import { cp, readdir, rm, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { imageFolders } from './export-all.ts'
import { readExport, restore } from './seed-data.ts'

const ROOT = join(import.meta.dirname, '..')
/** The dev server's API cache (nuxt dev keeps it on disk): stale once the data changes. */
const DEV_API_CACHE = join(ROOT, '.nuxt', 'cache', 'nitro', 'routes')
/** The Prisma CLI, run with this Node: no shell, so it works the same on Windows. */
const PRISMA = join(ROOT, 'node_modules', 'prisma', 'build', 'index.js')

/** The export folder of the command line: exactly one argument. */
export function parseArgs(args: string[]): string {
  if (args.length !== 1) {
    throw new Error(
      'Usage: npm run seed -- <export folder> (from npm run export-all)',
    )
  }
  return resolve(args[0]!)
}

const isDir = (path: string) =>
  stat(path).then(
    (s) => s.isDirectory(),
    () => false,
  )

/** Copy the export's images/<name> folders over the server's, file by file. */
async function copyImages(dir: string): Promise<void> {
  const source = join(dir, 'images')
  if (!(await isDir(source))) {
    console.log('No images in the export: image folders left as they are')
    return
  }
  const targets = imageFolders()
  for (const name of await readdir(source)) {
    const target = targets[name]
    if (!target) {
      console.log(`images/${name}: no such image folder, skipped`)
      continue
    }
    await cp(join(source, name), target, { recursive: true, force: true })
    console.log(`images/${name} copied to ${target}`)
  }
}

async function main(): Promise<void> {
  const dir = parseArgs(process.argv.slice(2))
  // Read and checked before anything changes: a broken export touches nothing.
  const data = await readExport(dir)
  const migrations = spawnSync(
    process.execPath,
    [PRISMA, 'migrate', 'deploy'],
    {
      cwd: ROOT,
      stdio: 'inherit',
    },
  )
  if (migrations.status !== 0) throw new Error('the migrations failed')
  const { prisma } = await import('../server/utils/prisma.ts')
  try {
    await restore(prisma, data)
  } finally {
    await prisma.$disconnect()
  }
  console.log(
    `${data.cards.length} cards, ${data.sets.length} sets, ${data.events.length} events, ${data.products.length} products, ${data.banlist.length} restrictions, ${data.sleeves.length} sleeves loaded`,
  )
  await copyImages(dir)
  await rm(DEV_API_CACHE, { recursive: true, force: true })
  console.log('Seed done. The dev API cache was cleared.')
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(
      'Seed failed:',
      error instanceof Error ? error.message : error,
    )
    process.exitCode = 1
  })
}
