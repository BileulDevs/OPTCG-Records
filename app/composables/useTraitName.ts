import { TRAIT_NAMES_FR } from '#shared/trait-names'

/** A trait's name in the visitor's language; the English name stays the filter value. */
export function useTraitName() {
  const { locale } = useI18n()
  return (trait: string) =>
    (locale.value === 'fr' && TRAIT_NAMES_FR[trait]) || trait
}
