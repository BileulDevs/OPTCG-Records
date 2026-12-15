/**
 * Key for searching card names: lower case, no accents, apostrophes dropped, other
 * punctuation as single spaces. "Eustass\"Captain\"Kid" → "eustass captain kid",
 * "Can't" → "cant", "Pokémon" → "pokemon".
 */
export function searchKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/** A search key shaped like the start of a card id: "op01 006 p1", "p 001", "op17 don01". */
const ID_KEY =
  /^([a-z]+\d*)(?: (\d{1,3}|don\d{0,2})(?: ([pr]\d*)(?: (fr|jp|cn))?)?)?$/

/**
 * Start of the card ids a search key (searchKey) may stand for: "op01 006" → "OP01-006",
 * "op01 006 p1" → "OP01-006_p1", "op06 118 p1 fr" → "OP06-118_p1-FR"; null when the key
 * is not shaped like an id. Letters alone ("zoro", "p") are a name, not a set code.
 */
export function idPrefix(key: string): string | null {
  const match = key.match(ID_KEY)
  if (!match || !(/\d/.test(match[1]!) || match[2])) return null
  const [, set, number, variant, language] = match
  return [
    set,
    number && `-${number}`,
    variant && `_${variant}`,
    language && `-${language}`,
  ]
    .join('')
    .toUpperCase()
    .replace(/_([PR])/, (_, kind: string) => `_${kind.toLowerCase()}`)
}
