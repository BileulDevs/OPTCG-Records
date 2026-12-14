// DON!! cards and trophy cards, entered by hand in data/don-cards.json and
// data/trophy-cards.json: the official card list lacks them. npm run normalize validates them
// and adds them to the file of their set, so the import and the API treat them like the other
// prints of that set.
import type { CardInput } from '../shared/schemas/card.ts'
import { CardInputSchema } from '../shared/schemas/card.ts'
import { cardId } from '../shared/card-data.ts'

export interface DonCardsResult {
  cards: CardInput[]
  /** One line per invalid entry; the normalization fails when there is any. */
  errors: string[]
}

/**
 * Validate the entries of a file of cards entered by hand, all of one type, with the shared
 * schema. They are already clean (written by hand), so they skip normalizeCard; source
 * defaults to MANUAL.
 */
export function validateDonCards(
  raw: unknown,
  type: 'DON' | 'Trophy' = 'DON',
  file = 'data/don-cards.json',
): DonCardsResult {
  if (!Array.isArray(raw)) {
    return { cards: [], errors: [`${file} must hold an array`] }
  }
  const cards: CardInput[] = []
  const errors: string[] = []
  const seen = new Set<string>()
  raw.forEach((entry: unknown, index) => {
    const label =
      (entry as { code?: unknown; artVariant?: unknown } | null)?.code ??
      `entry ${index}`
    const result = CardInputSchema.safeParse({
      source: 'MANUAL',
      ...(entry as object),
    })
    if (!result.success) {
      const issues = result.error.issues.map(
        (i) => `${i.path.join('.')} ${i.message}`,
      )
      errors.push(`${String(label)}: ${issues.join('; ')}`)
      return
    }
    const card = result.data
    const id = cardId(card)
    if (card.type !== type) {
      errors.push(`${id}: type must be ${type} in ${file}`)
    } else if (seen.has(id)) {
      errors.push(`${id}: listed twice`)
    } else {
      seen.add(id)
      cards.push(card)
    }
  })
  return { cards, errors }
}

/** Cards by set file with the DON!! cards added to their set, after its other cards. */
export function addDonCards(
  bySet: Map<string, CardInput[]>,
  donCards: CardInput[],
): Map<string, CardInput[]> {
  const merged = new Map(bySet)
  for (const [set, cards] of Map.groupBy(donCards, (card) => card.set)) {
    const sorted = [...cards].sort((a, b) =>
      cardId(a).localeCompare(cardId(b), 'en', { numeric: true }),
    )
    merged.set(set, [...(merged.get(set) ?? []), ...sorted])
  }
  return merged
}
