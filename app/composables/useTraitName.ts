import { TRAIT_NAMES_FR, TRAIT_NAMES_JA } from '#shared/trait-names'

const NAMES: Record<string, Readonly<Record<string, string>>> = {
  fr: TRAIT_NAMES_FR,
  ja: TRAIT_NAMES_JA,
}

export function useTraitName() {
  const { locale } = useI18n()
  return (trait: string) => NAMES[locale.value]?.[trait] ?? trait
}
