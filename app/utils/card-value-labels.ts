import { ATTRIBUTES, CARD_TYPES, KEYWORDS, TIMINGS } from '#shared/card-values'
import type { Translate } from './active-filters'

const GROUPS = {
  type: CARD_TYPES,
  attribute: ATTRIBUTES,
  keyword: KEYWORDS,
  // "passive" has no printed tag, so no label either.
  timing: TIMINGS.filter((timing) => timing !== 'passive'),
}

/**
 * A card value in the interface language, with the official French terms ("Character" →
 * "Personnage", "[Blocker]" → "Bloqueur"). The value itself stays English in the URL and
 * the API. DON!! reads the same in every language, "?" is Unknown; an unknown value (an old link)
 * is shown as given.
 */
export function cardValueLabel(
  t: Translate,
  group: keyof typeof GROUPS,
  value: string,
): string {
  if (group === 'type' && value === 'DON') return 'DON!!'
  const known = (GROUPS[group] as readonly string[]).includes(value)
  if (value === '?') return t('cardValues.unknown')
  if (!known) return value
  // Message keys keep letters only: "Rush: Character" → keyword.RushCharacter.
  return t(`cardValues.${group}.${value.replace(/[^A-Za-z]/g, '')}`)
}
