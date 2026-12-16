import { describe, expect, test } from 'vitest'
import { changedImages, parseHost, parseListing } from '../../scripts/server.ts'

describe('parseHost', () => {
  test('accepts user@address and ssh:// addresses', () => {
    expect(parseHost('ubuntu@203.0.113.10')).toBe('ubuntu@203.0.113.10')
    expect(parseHost('ssh://ubuntu@localhost:2222')).toBe(
      'ssh://ubuntu@localhost:2222',
    )
  })

  test.each([undefined, '', '-oProxyCommand=calc', 'host; rm -rf /'])(
    'refuses %s',
    (value) => {
      expect(() => parseHost(value)).toThrow('DEPLOY_HOST')
    },
  )
})

describe('changedImages', () => {
  const file = (path: string, size = 10, mtime = 100) => ({ path, size, mtime })

  test('keeps the new, resized and re-dated images only', () => {
    const remote = parseListing(
      '10 100.5000000000 same.webp\n9 100.0 cut short.webp\n10 99.9 older.webp\n',
    )
    const local = ['same.webp', 'cut short.webp', 'older.webp', 'new.webp'].map(
      (path) => file(path),
    )

    expect(changedImages(local, remote).map((f) => f.path)).toEqual([
      'cut short.webp',
      'older.webp',
      'new.webp',
    ])
  })

  test('sends everything to an empty server', () => {
    expect(changedImages([file('a.webp')], parseListing(''))).toHaveLength(1)
  })
})
