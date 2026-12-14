import type { SetResponse } from '#shared/schemas/card'

/**
 * Display name of a set in the visitor's language: the kind and title of its English
 * product name (splitSetName), replaced by the language's own when it has one
 * (`setNames.<code>` and `setKinds.<kind>` in the locale file).
 */
export function useSetName() {
  const { t, te } = useI18n()
  return (set: { code: string | null; name: SetResponse['name'] }) => {
    const { kind, title } = splitSetName(set.name)
    const titleKey = `setNames.${set.code}`
    const kindKey = `setKinds.${kind}`
    return {
      kind: kind && te(kindKey) ? t(kindKey) : kind,
      title: set.code && te(titleKey) ? t(titleKey) : title,
    }
  }
}
