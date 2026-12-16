import { ATTRIBUTES } from '#shared/card-values'

type Attribute = (typeof ATTRIBUTES)[number]

// "?" is printed on a few cards (Imu, Saint Gunko): not a file name.
const fileName = (attribute: string) =>
  attribute === '?' ? 'unknown' : attribute.toLowerCase()

export function attributeIcon(attribute: Attribute): string {
  return `/images/attributes/${fileName(attribute)}.webp`
}

/**
 * Pairs printed as one split icon, named in ATTRIBUTES order
 * (public/images/attributes/<first>_<second>.webp): every pair found on a card so far.
 * Add the name here with the file when a new pair is printed.
 */
const PAIR_ICONS = new Set([
  'slash_strike',
  'slash_special',
  'slash_wisdom',
  'slash_ranged',
  'strike_special',
  'strike_wisdom',
  'strike_ranged',
  'special_wisdom',
])

/**
 * Icon of a card's attributes: its own for one, the split icon for a pair, whatever
 * their order; null when no icon exists (a new pair), so the name alone is shown.
 */
export function attributesIcon(attributes: readonly string[]): string | null {
  if (attributes.length === 1) return attributeIcon(attributes[0] as Attribute)
  if (attributes.length !== 2) return null
  const rank = (a: string) => ATTRIBUTES.indexOf(a as Attribute)
  const name = attributes
    .toSorted((a, b) => rank(a) - rank(b))
    .map(fileName)
    .join('_')
  return PAIR_ICONS.has(name) ? `/images/attributes/${name}.webp` : null
}
