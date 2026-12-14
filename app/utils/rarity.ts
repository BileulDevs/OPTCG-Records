import { SPECIAL_RARITY_LABELS } from '#shared/card-values'

type SpecialRarity = keyof typeof SPECIAL_RARITY_LABELS

/** Rarity as shown on the site: "R", or "SR / SP", "SEC / SP / Manga" with special rarities. */
export function rarityLabel(card: {
  rarity: string
  specialRarities: SpecialRarity[]
}): string {
  // A trophy card is TROPHY in both: shown once, "Trophy".
  return [...new Set([card.rarity, ...card.specialRarities])]
    .map((r) => SPECIAL_RARITY_LABELS[r as SpecialRarity] ?? r)
    .join(' / ')
}

/**
 * Whether the language of a print is shown: when not English, and on every TR, which come
 * out in several languages (data/foreign-prints.json), so the English ones read "EN" too.
 */
export function showsLanguage(card: {
  language: string
  specialRarities: SpecialRarity[]
}): boolean {
  return card.language !== 'EN' || card.specialRarities.includes('TR')
}
