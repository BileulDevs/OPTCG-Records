// The card shown in a sleeve of the simulator until the visitor picks one.
import type { Card } from '../generated/prisma/client.ts'
import { namesIn } from './character-names.ts'

export type Print = Pick<
  Card,
  'id' | 'name' | 'artVariant' | 'rarity' | 'specialRarities' | 'language'
>

/** Best first: from Manga down to common. */
const TIERS = ['MANGA', 'TR', 'SP', 'SEC', 'SR', 'L', 'R', 'UC', 'C', 'P']

/** "Red ver. Monkey.D.Luffy ②" → "Monkey.D.Luffy", "Luffy & Ace" → "Luffy". */
export const characterName = (character: string): string =>
  namesIn(character)[0]!

type Ranked = Omit<Print, 'id' | 'name'>

/** The best tier, then the best rarity, then English, then the latest variant. */
function score(print: Ranked, tiers: string[]): number[] {
  const tier = tiers.findIndex(
    (t) => t === print.rarity || print.specialRarities.includes(t),
  )
  return [
    -tier,
    -tiers.indexOf(print.rarity),
    print.language === 'EN' ? 1 : 0,
    Number.parseInt(print.artVariant?.slice(1) ?? '0'),
  ]
}

const sorter =
  (tiers: string[]) =>
  (a: Ranked, b: Ranked): number => {
    const [x, y] = [score(a, tiers), score(b, tiers)]
    const i = x.findIndex((value, k) => value !== y[k])
    return i < 0 ? 0 : y[i]! - x[i]!
  }

/** Sorts prints, the highest first; a trophy counts as its printed rarity. */
export const byRank = sorter(TIERS)

/** Sorts prints of any kind, the rarest first: the trophies on top, the DON!! last. */
export const byRarity = sorter([
  'TROPHY',
  ...TIERS,
  'GOLD',
  'FOIL',
  'PROMO',
  'STANDARD',
])

/** Id of the highest print of a character; null when no card has that name (a fruit, a pattern). */
export function highestPrint(name: string, prints: Print[]): string | null {
  const own = prints.filter(
    (p) => p.name.startsWith(name) && TIERS.includes(p.rarity),
  )
  return name ? (own.sort(byRank)[0]?.id ?? null) : null
}
