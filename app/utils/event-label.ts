/**
 * What an event is called on the site: a championship by its years, read from its code
 * ("CS-2023" → 2023, "CS-25-26" or "CS-25-26-S1" → 2025-2026), and its season (1), null when
 * it has none;
 * a tournament series by its name ("Tournament Packs").
 */
export function eventLabel(
  code: string,
  name: string,
): { title: string; season: number | null; championship: boolean } {
  const year = /^CS-(\d{4})$/.exec(code)
  if (year) return { title: year[1]!, season: null, championship: true }
  const split = /^CS-(\d{2})-(\d{2})(?:-S(\d+))?$/.exec(code)
  if (split) {
    return {
      title: `20${split[1]}-20${split[2]}`,
      season: split[3] ? Number(split[3]) : null,
      championship: true,
    }
  }
  return { title: name, season: null, championship: false }
}

/** Order of the event pages: the championships, newest first, then the most cards first. */
export function compareEvents(
  a: { code: string; cardCount: number },
  b: { code: string; cardCount: number },
): number {
  const isChampionship = (code: string) => code.startsWith('CS-')
  if (isChampionship(a.code) && isChampionship(b.code))
    return b.code.localeCompare(a.code)
  return (
    Number(isChampionship(b.code)) - Number(isChampionship(a.code)) ||
    b.cardCount - a.cardCount
  )
}
