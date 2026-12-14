import type { LocationQuery } from 'vue-router'
import { COLORS } from '#shared/card-values'

/** vue-i18n's t(), passed in so this stays a plain function. */
export type Translate = (key: string, named?: Record<string, unknown>) => string

export interface ActiveFilter {
  key: string
  label: string
  /** The list query without this one value, page reset. */
  query: Record<string, string[]>
}

/** Parameters that tune the list without filtering it. */
const NOT_FILTERS = new Set(['page', 'limit', 'sort', 'order'])

/** Filters shown as "<label> <value>", with their message key. */
const LABELLED = new Set([
  'trait',
  'artist',
  'event',
  'costMin',
  'costMax',
  'powerMin',
  'powerMax',
])

/** Card values translated in the interface language; rarities stay as printed. */
const TRANSLATED = new Set(['type', 'attribute', 'keyword', 'timing'] as const)

function labelOf(
  t: Translate,
  key: string,
  value: string,
  traitName: (trait: string) => string,
): string {
  if (key === 'trait')
    return t('filters.active.trait', { value: traitName(value) })
  if (key === 'q') return t('filters.active.search', { value })
  if (key === 'color' && (COLORS as readonly string[]).includes(value))
    return t(`colors.${value}`)
  if (TRANSLATED.has(key as 'type'))
    return cardValueLabel(t, key as 'type', value)
  if (key === 'variant' && value === 'none') return t('filters.active.baseOnly')
  if (key === 'includeReleased') return t('filters.active.includeReleased')
  if (LABELLED.has(key)) return t(`filters.active.${key}`, { value })
  return value
}

/** One removable chip per filter value of the card list's query. */
export function activeFilters(
  query: LocationQuery,
  t: Translate,
  /** A trait's name in the interface language (useTraitName); the query keeps the English. */
  traitName: (trait: string) => string = (trait) => trait,
): ActiveFilter[] {
  const keys = Object.keys(query).filter((k) => !NOT_FILTERS.has(k))
  const all = Object.fromEntries(
    Object.keys(query)
      .filter((k) => k !== 'page')
      .map((k) => [k, queryValues(query, k)]),
  )
  return keys.flatMap((key) =>
    queryValues(query, key).map((value) => ({
      key: `${key}=${value}`,
      label: labelOf(t, key, value, traitName),
      query: { ...all, [key]: all[key]!.filter((v) => v !== value) },
    })),
  )
}
