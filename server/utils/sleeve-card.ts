// The card shown in a sleeve of the simulator until the visitor picks one.
import type { Card } from '../generated/prisma/client.ts'

export type Print = Pick<
  Card,
  'id' | 'name' | 'artVariant' | 'rarity' | 'specialRarities' | 'language'
>

/** Best first: from Manga down to common. */
const TIERS = ['MANGA', 'TR', 'SP', 'SEC', 'SR', 'L', 'R', 'UC', 'C', 'P']

/** "Red ver. Monkey.D.Luffy ②" → "Monkey.D.Luffy", "Luffy & Ace" → "Luffy". */
export function characterName(character: string): string {
  return character
    .replace(/^.*\bver\.\s*/i, '')
    .split('&')[0]!
    .replace(/[②-⑳]/g, '')
    .trim()
}

/** The best tier, then the best rarity, then English, then the latest variant. */
function score(print: Print): number[] {
  const tier = TIERS.findIndex((t) =>
    [print.rarity, ...print.specialRarities].includes(t),
  )
  return [
    -tier,
    -TIERS.indexOf(print.rarity),
    print.language === 'EN' ? 1 : 0,
    Number.parseInt(print.artVariant?.slice(1) ?? '0'),
  ]
}

/** Sorts prints, the highest first. */
export function byRank(a: Print, b: Print): number {
  const [x, y] = [score(a), score(b)]
  const i = x.findIndex((value, k) => value !== y[k])
  return i < 0 ? 0 : y[i]! - x[i]!
}

/** Id of the highest print of a character; null when no card has that name (a fruit, a pattern). */
export function highestPrint(name: string, prints: Print[]): string | null {
  const own = prints.filter(
    (p) => p.name.startsWith(name) && TIERS.includes(p.rarity),
  )
  return name ? (own.sort(byRank)[0]?.id ?? null) : null
}
