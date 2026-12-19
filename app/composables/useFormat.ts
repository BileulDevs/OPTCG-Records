export function useFormat() {
  const { locale, locales } = useI18n()
  const tag = computed(
    () => locales.value.find((l) => l.code === locale.value)?.language,
  )

  /** 1234 → "1 234" in French, "1,234" in English. */
  const number = (value: number): string => value.toLocaleString(tag.value)

  /**
   * "2022-12-02" → "2 décembre 2022" / "December 2, 2022", read in UTC like the date it is;
   * a month alone, "2024-06" → "juin 2024" / "June 2024".
   */
  function date(iso: string): string {
    const text = new Date(iso).toLocaleDateString(tag.value, {
      ...(iso.length > 7 && { day: 'numeric' }),
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    })
    // French writes the first of the month "1er avril".
    return locale.value === 'fr' ? text.replace(/^1 /, '1er ') : text
  }

  return { number, date }
}
