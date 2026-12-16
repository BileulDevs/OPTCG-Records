import type { SetResponse } from '#shared/schemas/card'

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
