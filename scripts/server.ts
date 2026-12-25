// Update the production server over SSH (docs/deployment.md), from this PC.
// Usage: npm run server:deploy            build origin/main here and start it on the server
//        npm run server:deploy -- <ref>   the same with another commit or branch
//        npm run server:data              send the images that changed, then this PC's database
//        npm run server:data -- --remove  the same, and remove the server's images that are gone here
//        npm run server:data -- --list    only list those images, as JSON
// Needs Docker running here and DEPLOY_HOST in .env (user@address).
import 'dotenv/config'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { readdir, stat } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { pipeline } from 'node:stream/promises'

const ROOT = join(import.meta.dirname, '..')
const IMAGES_DIR = join(ROOT, 'data', 'images')
const MB = 1_000_000
const IMAGE = 'optcg-records'
/** Start of every command on the server: stop at the first error, work in the site's folder. */
const REMOTE = 'set -eu; mkdir -p ~/optcg/images ~/optcg/logs; cd ~/optcg; '
const SSH_OPTIONS = ['-o', 'ServerAliveInterval=30']
/** The images named in the file removed-images: kept in an archive, then deleted. */
const KEEP_REMOVED =
  'tar -cf previous-images.tar -C images --null --verbatim-files-from -T removed-images'
const DELETE_REMOVED = '(cd images; xargs -0 -r rm -f -- < ../removed-images)'

export interface ImageFile {
  path: string
  size: number
  /** Last change, in whole seconds: tar keeps no more. */
  mtime: number
}

/** DEPLOY_HOST, refused when ssh could read it as an option. */
export function parseHost(value: string | undefined): string {
  if (!value || !/^[\w][\w.@:/-]*$/.test(value)) {
    throw new Error('Set DEPLOY_HOST in .env, e.g. ubuntu@203.0.113.10')
  }
  return value
}

/** The server's images, from the lines "<size> <mtime> <path>" of `find`. */
export function parseListing(listing: string): ImageFile[] {
  return listing
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const [size, mtime, ...path] = line.split(' ')
      return {
        path: path.join(' '),
        size: Number(size),
        mtime: Math.floor(Number(mtime)),
      }
    })
}

/** Local images that are missing on the server or differ there by size or date. */
export function changedImages(
  local: ImageFile[],
  remote: ImageFile[],
): ImageFile[] {
  const known = new Map(remote.map((f) => [f.path, f]))
  return local.filter((f) => {
    const other = known.get(f.path)
    return other?.size !== f.size || other.mtime !== f.mtime
  })
}

/** Images of the server that are gone here. */
export function extraImages(local: ImageFile[], remote: ImageFile[]): string[] {
  if (!local.length) throw new Error(`no image in ${IMAGES_DIR}`)
  const paths = new Set(local.map((f) => f.path))
  return remote.map((f) => f.path).filter((path) => !paths.has(path))
}

/** Run a program to its end and return its output; throws when it fails. */
function run(command: string, args: string[], input?: Buffer): Buffer {
  return execFileSync(command, args, {
    cwd: ROOT,
    input,
    stdio: [input ? 'pipe' : 'ignore', 'pipe', 'inherit'],
    maxBuffer: 2 ** 31,
  })
}

const remote = (host: string, script: string, input?: Buffer) =>
  run('ssh', [...SSH_OPTIONS, host, REMOTE + script], input).toString()

async function deploy(host: string, ref: string): Promise<void> {
  run('git', ['fetch', '--quiet', 'origin'])
  const git = (...args: string[]) =>
    run('git', ['-c', 'core.autocrlf=false', ...args])
  // The commit itself, not the working folder: unfinished changes never go online.
  const commit = git('rev-parse', '--verify', `${ref}^{commit}`)
    .toString()
    .trim()
  const version = git('log', '-1', '--format=%h %s', commit).toString().trim()
  console.log(`Building ${version}`)
  run(
    'docker',
    [
      'build',
      '--quiet',
      '--label',
      `version=${version}`,
      '--tag',
      `${IMAGE}:next`,
      '-',
    ],
    git('archive', commit),
  )
  console.log('Sending it to the server')
  remote(
    host,
    // The passwords are made on the server, once, and never leave it.
    `tar -x --strip-components=1
    [ -f .env ] || (umask 077; printf 'POSTGRES_PASSWORD=%s\\nNUXT_ADMIN_TOKEN=%s\\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" > .env)`,
    git('archive', commit, 'deploy'),
  )
  console.log(
    remote(
      host,
      `sudo docker load --quiet
      id() { sudo docker image inspect --format '{{.Id}}' "${IMAGE}:$1" 2>/dev/null || true; }
      if [ -n "$(id latest)" ] && [ "$(id latest)" != "$(id next)" ]; then
        sudo docker tag ${IMAGE}:latest ${IMAGE}:previous
      fi
      sudo docker tag ${IMAGE}:next ${IMAGE}:latest
      sudo docker image rm ${IMAGE}:next
      # The site runs as node (1000) in its container and writes its log there.
      sudo install -d -o 1000 -g 1000 app-logs
      sudo docker compose up --detach --wait --remove-orphans
      sudo docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile
      sudo docker image prune --force
      sudo docker compose ps --format 'table {{.Service}}\t{{.Status}}'`,
      run('docker', ['save', `${IMAGE}:next`]),
    ),
  )
}

async function localImages(): Promise<ImageFile[]> {
  const entries = await readdir(IMAGES_DIR, {
    recursive: true,
    withFileTypes: true,
  })
  return Promise.all(
    entries
      .filter((entry) => entry.isFile())
      .map(async (entry) => {
        const file = join(entry.parentPath, entry.name)
        const { size, mtimeMs } = await stat(file)
        return {
          path: relative(IMAGES_DIR, file).replaceAll('\\', '/'),
          size,
          mtime: Math.floor(mtimeMs / 1000),
        }
      }),
  )
}

/** Stream the files as one archive; a transfer cut short resumes on the next run. */
async function sendImages(host: string, files: ImageFile[]): Promise<void> {
  const total = files.reduce((sum, f) => sum + f.size, 0)
  console.log(`${files.length} images to send (${Math.ceil(total / MB)} MB)`)
  const tar = spawn('tar', ['-cf', '-', '-T', '-'], {
    cwd: IMAGES_DIR,
    stdio: ['pipe', 'pipe', 'inherit'],
  })
  const ssh = spawn(
    'ssh',
    [...SSH_OPTIONS, host, `${REMOTE}tar -x -C images`],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  )
  const exits = Promise.all([once(tar, 'close'), once(ssh, 'close')])
  let sent = 0
  let shown = 0
  tar.stdout.on('data', (chunk: Buffer) => {
    sent += chunk.length
    const percent = Math.min(100, Math.floor((sent / total) * 100))
    if (percent >= shown + 5) console.log(`  ${(shown = percent)} %`)
  })
  tar.stdin.end(files.map((f) => f.path).join('\n'))
  await pipeline(tar.stdout, ssh.stdin)
  const [[tarCode], [sshCode]] = await exits
  if (tarCode !== 0 || sshCode !== 0) {
    throw new Error('images not fully sent; run the command again')
  }
}

const remoteImages = (host: string): ImageFile[] =>
  parseListing(remote(host, "cd images; find . -type f -printf '%s %T@ %P\\n'"))

async function sendData(host: string, isRemoving: boolean): Promise<void> {
  const db = (...args: string[]) =>
    run('docker', ['compose', 'exec', '-T', 'db', ...args])
  const query = 'SELECT count(*) FROM "Card"'
  const cards = Number(
    db('psql', '-U', 'punk', '-d', 'punk_records', '-Atc', query),
  )
  if (!cards) throw new Error('no card in the local database, nothing sent')

  const local = await localImages()
  const listing = remoteImages(host)
  const extra = extraImages(local, listing)
  const changed = changedImages(local, listing)
  // Images first: a new card must not appear without its picture.
  if (changed.length) await sendImages(host, changed)
  else console.log('Images already up to date')
  if (extra.length) {
    console.log(
      isRemoving
        ? `${extra.length} images to remove:\n${extra.join('\n')}`
        : `${extra.length} images only on the server, left there (--list shows them)`,
    )
  }
  // Written even when empty: going back to the previous data puts back those of this run only.
  const removed = isRemoving ? extra.map((path) => `${path}\0`).join('') : ''
  remote(host, 'cat > removed-images', Buffer.from(removed))

  console.log(`Sending the database (${cards} cards)`)
  // One transaction: the site keeps its data if anything fails. The restart empties its cache.
  // The schema is emptied first: pg_restore --clean stops on a table that this PC no longer has.
  remote(
    host,
    `cat > incoming.dump
    sudo docker compose exec -T db pg_dump -U optcg -d optcg --format=custom > previous.dump
    ${KEEP_REMOVED}
    sudo docker compose exec -T db pg_restore --no-owner --no-privileges --file=- < incoming.dump > incoming.sql
    { echo 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'; cat incoming.sql; } |
      sudo docker compose exec -T db psql -U optcg -d optcg --quiet --output=/dev/null --set=ON_ERROR_STOP=1 --single-transaction --file=-
    rm incoming.dump incoming.sql
    ${DELETE_REMOVED}
    sudo docker compose restart app
    sudo docker compose up --detach --wait app`,
    db('pg_dump', '-U', 'punk', '-d', 'punk_records', '--format=custom'),
  )
  console.log('Data online')
}

async function main(): Promise<void> {
  const [command, ref, ...rest] = process.argv.slice(2)
  if (command === 'deploy' && rest.length === 0) {
    await deploy(parseHost(process.env.DEPLOY_HOST), ref ?? 'origin/main')
  } else if (command === 'data' && ref === '--list' && !rest.length) {
    const listing = remoteImages(parseHost(process.env.DEPLOY_HOST))
    console.log(JSON.stringify(extraImages(await localImages(), listing)))
  } else if (
    command === 'data' &&
    (!ref || ref === '--remove') &&
    !rest.length
  ) {
    await sendData(parseHost(process.env.DEPLOY_HOST), ref === '--remove')
  } else {
    throw new Error(
      'Usage: npm run server:deploy [-- <ref>] or npm run server:data [-- --remove | --list]',
    )
  }
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    console.error(
      'Server update failed:',
      error instanceof Error ? error.message : error,
    )
    process.exitCode = 1
  })
}
