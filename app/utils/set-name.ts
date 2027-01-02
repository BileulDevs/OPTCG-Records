import type { SetResponse } from '#shared/schemas/card'
import { productSetCodes } from '#shared/released-in'
import { isUpcoming } from './release-key'

const SMALL_WORDS = new Set([
  'a',
  'an',
  'and',
  'of',
  'on',
  'the',
  'in',
  'to',
  'vs',
])

/** "THE DOMINANCE OF GOD" → "The Dominance of God"; mixed case is kept as written. */
function titleCase(text: string): string {
  if (text !== text.toUpperCase()) return text
  return text
    .toLowerCase()
    .split(' ')
    .map((word, i) =>
      i > 0 && SMALL_WORDS.has(word)
        ? word
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ')
}

/**
 * Product name of a set split for display: "BOOSTER PACK -ROMANCE DAWN- [OP-01]" gives
 * kind "Booster pack" and title "Romance Dawn". A name without that shape is the title.
 */
export function splitSetName(name: SetResponse['name']): {
  kind: string | null
  title: string | null
} {
  if (!name) return { kind: null, title: null }
  const match = name.match(/^(.+?)\s+-(.+)-\s*(\[.*\])?$/)
  if (!match) return { kind: null, title: titleCase(name.trim()) }
  const kind = match[1]!.trim().toLowerCase()
  return {
    kind: kind.charAt(0).toUpperCase() + kind.slice(1),
    title: titleCase(match[2]!.trim()),
  }
}

/**
 * A product a card comes from, as the card list writes it, with the set it points to:
 * "-Anime 25th Collection- [EB-02]" gives set "EB-02" and title "Anime 25th Collection";
 * "[OP05]" becomes "OP-05", and a double code "[OP15-EB04]" points to its first set.
 * A product without a set code (promos, events) keeps its text and no set.
 */
export function productSet(product: string): {
  code: string | null
  title: string
} {
  const code = productSetCodes(product)[0]
  if (!code) return { code: null, title: product }
  const name = product.slice(0, product.lastIndexOf('[')).trim()
  return {
    code,
    title:
      titleCase(name.replace(/^[^-]*-(.+)-(\s*\(.+\))?$/, '$1$2').trim()) ||
      name,
  }
}

/** Families of sets in the order the lists show them, by the prefix of their codes. */
const FAMILIES = ['OP', 'EB', 'PRB', 'PEB', 'P', 'WT100', 'TR', 'ST']

/** Place of a set or of a family in the lists; a new family comes before the promos. */
export function familyRank(code: string): number {
  const rank = FAMILIES.indexOf(code.split('-')[0]!)
  return rank < 0 ? FAMILIES.indexOf('P') - 0.5 : rank
}

const BOOSTER_CODE = /^(OP|EB|PRB|PEB)-\d+$/

/**
 * The last booster released that has cards, the set the home page showcases. On the same day, the
 * last of the list: the API gives an OP after an EB. The cards of a premium booster can all have
 * the number of another set: what counts is what came out in it.
 */
export function latestBooster(
  sets: SetResponse[],
  today?: string,
): SetResponse | null {
  const releasedAt = (s: SetResponse) => s.releasedAt ?? ''
  return (
    sets
      .filter(
        (s) =>
          BOOSTER_CODE.test(s.code) &&
          s.releasedCount > 0 &&
          s.releasedAt &&
          !isUpcoming(s.releasedAt, today),
      )
      .sort((a, b) => releasedAt(a).localeCompare(releasedAt(b)))
      .at(-1) ?? null
  )
}
