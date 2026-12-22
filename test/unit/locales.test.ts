import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Every interface language must say everything: a key missing in one file would show the
// English fallback (or the raw key) to its readers.
const dir = new URL('../../i18n/locales/', import.meta.url)
const locales = readdirSync(dir).filter((f) => f.endsWith('.json'))

type Messages = { [key: string]: string | Messages }

function entries(node: Messages, prefix = ''): [string, string][] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value] as [string, string]]
      : entries(value, `${prefix}${key}.`),
  )
}

// Set names and kinds are data, not interface text: a language names only the sets it
// translates, and the others keep their English product name.
const OWN_DATA = /^set(Names|Kinds)\./

const read = (file: string) =>
  entries(
    JSON.parse(readFileSync(new URL(file, dir), 'utf8')) as Messages,
  ).filter(([key]) => !OWN_DATA.test(key))

describe('interface translations', () => {
  const reference = read('en.json').map(([key]) => key)

  it.each(locales)('%s has the same keys as en.json', (file) => {
    expect(
      read(file)
        .map(([key]) => key)
        .sort(),
    ).toEqual([...reference].sort())
  })

  it.each(locales)('%s has no empty message', (file) => {
    expect(read(file).filter(([, value]) => !value.trim())).toEqual([])
  })

  it.each(locales)('%s uses the same placeholders as en.json', (file) => {
    // Counted once: Japanese has no plural, where English repeats {count} in each form.
    const placeholders = (text: string) =>
      [...new Set([...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort()
    const english = Object.fromEntries(read('en.json'))
    for (const [key, value] of read(file)) {
      expect(placeholders(value), key).toEqual(placeholders(english[key]!))
    }
  })
})
