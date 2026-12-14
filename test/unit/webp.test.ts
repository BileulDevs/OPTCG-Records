import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { webpTasks } from '../../scripts/convert-webp'
import { saveAsWebp, TCG_CARD_WEBP, toWebp, webpArgs } from '../../scripts/webp'

describe('webpArgs', () => {
  it('caps the width without enlarging, and drops the metadata', () => {
    const args = webpArgs('a.png', 'a.webp', { width: 300, quality: 75 })
    expect(args).toContain("scale=w='min(300,iw)':h=-1")
    expect(args.join(' ')).toMatch(
      /-map_metadata -1 .*-quality 75 -f webp a\.webp$/,
    )
  })

  it('keeps the size without a width', () => {
    expect(webpArgs('a.png', 'a.webp', { quality: 80 })).not.toContain('-vf')
  })

  it('rounds the corners after the resize, in one filter chain', () => {
    const args = webpArgs('a.jpg', 'a.webp', TCG_CARD_WEBP)
    const chain = args[args.indexOf('-vf') + 1]!
    expect(chain).toMatch(/^scale=w='min\(600,iw\)':h=-1,format=rgba,geq=/)
  })

  it('crops before the resize', () => {
    const args = webpArgs('a.png', 'a.webp', {
      width: 600,
      quality: 80,
      crop: '997:588:96:79',
    })
    expect(args[args.indexOf('-vf') + 1]).toBe(
      "crop=997:588:96:79,scale=w='min(600,iw)':h=-1",
    )
  })
})

describe('webpTasks', () => {
  const outputs = (files: string[]) =>
    webpTasks(files).map(({ input, output }) => `${input}>${output}`)

  it('encodes each PNG or JPEG print next to its source', () => {
    expect(outputs(['OP01-001.png', 'OP17-DON01.jpg'])).toEqual([
      'OP01-001.png>OP01-001.webp',
      'OP17-DON01.jpg>OP17-DON01.webp',
    ])
  })

  it('skips what exists, so a run can resume', () => {
    expect(outputs(['OP01-001.png', 'OP01-001.webp'])).toEqual([])
    // The French list is downloaded as WebP: nothing to do.
    expect(outputs(['OP06-118_p2-FR.webp'])).toEqual([])
  })

  it('prefers the PNG when a print has a JPEG too', () => {
    expect(outputs(['P-033.jpg', 'P-033.png', 'P-033.jpeg'])).toEqual([
      'P-033.png>P-033.webp',
    ])
  })

  it('writes the WebP in the language and set folder of its source', () => {
    expect(outputs(['en/OP01/OP01-001.jpg', 'fr/OP01/OP01-001.png'])).toEqual([
      'en/OP01/OP01-001.jpg>en/OP01/OP01-001.webp',
      'fr/OP01/OP01-001.png>fr/OP01/OP01-001.webp',
    ])
    expect(outputs(['en/OP01/OP01-001.png', 'en/OP01/OP01-001.webp'])).toEqual(
      [],
    )
  })

  it('leaves out files that are not print images', () => {
    expect(outputs(['notes.txt', '../x.png', 'OP01-001.png.part'])).toEqual([])
  })
})

const hasFfmpeg = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
})()

// shortcut: needs ffmpeg on the PATH, which CI does not install; add it there to run these.
describe.skipIf(!hasFfmpeg)('toWebp', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'webp-'))
  afterAll(() => rm(dir, { recursive: true, force: true }))

  const width = (file: string) =>
    execFileSync('ffprobe', [
      ...['-v', 'error', '-show_entries', 'stream=width'],
      ...['-of', 'csv=p=0', file],
    ])
      .toString()
      .trim()

  it('writes a smaller WebP and keeps the source', async () => {
    const png = join(dir, 'card.png')
    execFileSync('ffmpeg', [
      ...['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=600x838'],
      ...['-frames:v', '1', png],
    ])
    await toWebp(png, join(dir, 'small.webp'), { width: 300, quality: 75 })
    expect(width(join(dir, 'small.webp'))).toBe('300')
    expect(existsSync(png)).toBe(true)
  })

  it('makes the corners transparent and keeps the middle opaque', async () => {
    const jpg = join(dir, 'tcg.jpg')
    execFileSync('ffmpeg', [
      ...['-v', 'error', '-f', 'lavfi', '-i', 'color=white:size=600x838'],
      ...['-frames:v', '1', jpg],
    ])
    await toWebp(jpg, join(dir, 'tcg.webp'), TCG_CARD_WEBP)
    const alpha = execFileSync('ffmpeg', [
      ...['-v', 'error', '-i', join(dir, 'tcg.webp')],
      ...['-vf', 'alphaextract', '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
    ])
    const at = (x: number, y: number) => alpha[y * 600 + x]
    expect([at(0, 0), at(599, 0), at(0, 837), at(599, 837)]).toEqual([
      0, 0, 0, 0,
    ])
    expect([at(300, 0), at(0, 400), at(300, 419)]).toEqual([255, 255, 255])
  })

  it('fails on a file that is not an image, leaving nothing behind', async () => {
    const fake = join(dir, 'fake.png')
    await writeFile(fake, 'not an image')
    await expect(
      toWebp(fake, join(dir, 'fake.webp'), { quality: 80 }),
    ).rejects.toThrow()
    expect(
      (await readdir(dir)).filter((f) => f.startsWith('fake.webp')),
    ).toEqual([])
  })

  it('saves downloaded bytes as WebP, with no temporary file left', async () => {
    const bytes = execFileSync('ffmpeg', [
      ...['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=670x670'],
      ...['-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-'],
    ])
    await saveAsWebp(bytes, join(dir, 'set.webp'), { width: 600, quality: 80 })
    expect(width(join(dir, 'set.webp'))).toBe('600')
    await expect(
      saveAsWebp(Buffer.from('not an image'), join(dir, 'bad.webp'), {
        quality: 80,
      }),
    ).rejects.toThrow()
    expect((await readdir(dir)).filter((f) => f.startsWith('bad.'))).toEqual([])
  })
})
