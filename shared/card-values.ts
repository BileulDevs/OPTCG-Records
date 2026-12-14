// Closed lists of card values, without Zod so pages can import them cheaply.
// They come from the official card list (scraped 2026-11-28); extend them when a new set
// brings a new value.
/**
 * "DON" is a DON!! card: entered by hand (data/don-cards.json), no stats and no effect.
 * "Trophy" is a trophy card given to a tournament winner: entered by hand
 * (data/trophy-cards.json) in its own set TR, numbered apart from the promos.
 */
export const CARD_TYPES = [
  'Leader',
  'Character',
  'Event',
  'Stage',
  'DON',
  'Trophy',
] as const

/**
 * Print id: card number ("OP01-001", "P-001", or "OP17-DON01" for a DON!! card) and an
 * optional variant suffix ("_p1", "_r1"), with the language of a print the English list
 * lacks ("_p2-FR", see data/foreign-prints.json). Also the file name of a card image.
 */
export const PRINT_ID =
  /^[A-Z]+\d*-(\d{3,4}|DON\d{2,3})(_[pr]\d+(-(FR|JP|CN))?)?$/

/** Versions of a DON!! card, used as its rarity; extend the list for a new version. */
export const DON_RARITIES = ['STANDARD', 'GOLD', 'FOIL', 'PROMO'] as const

/**
 * Language of a print: the official English list, or a print of another language (Japanese
 * or Chinese DON!!, the prints of data/foreign-prints.json).
 */
export const LANGUAGES = ['EN', 'FR', 'JP', 'CN'] as const
export type Language = (typeof LANGUAGES)[number]

/**
 * Path of a print image under its images folder, by language then set number:
 * "en/OP01/OP01-001_p1.webp", "fr/OP06/OP06-118_p1-FR.webp", "jp/OP01/OP01-DON01_p1.webp".
 */
export function imageFile(id: string, language: string): string {
  return `${language.toLowerCase()}/${id.slice(0, id.indexOf('-'))}/${id}.webp`
}

export const COLORS = [
  'Red',
  'Green',
  'Blue',
  'Purple',
  'Black',
  'Yellow',
] as const
export const RARITIES = ['L', 'C', 'UC', 'R', 'SR', 'SEC', 'P'] as const
/**
 * Special rarities of a print, on top of the rarity of its card (Card.specialRarities): OP01-047_p2
 * is an SR printed as an SP CARD, shown "SR / SP". The official list gives SP CARD and TR as
 * the print's rarity (normalize moves them here); MANGA is set by hand in corrections.json.
 * A print can have several (OP05-119_p7 is SP and Manga). In the filters they are an AND.
 */
// shortcut: TESTING marks the prints of data/extra-prints.json while they are reviewed; remove it
// (here, in the labels and in scripts/foreign-prints.ts) once the review is done.
export const SPECIAL_RARITIES = [
  'SP',
  'TR',
  'MANGA',
  'TROPHY',
  'WT100',
  'TESTING',
] as const
/** How the site shows a special rarity. */
export const SPECIAL_RARITY_LABELS: Record<
  (typeof SPECIAL_RARITIES)[number],
  string
> = {
  SP: 'SP',
  TR: 'TR',
  MANGA: 'Manga',
  TROPHY: 'Trophy',
  WT100: 'WT100',
  TESTING: 'TESTING',
}
/**
 * Rarities of Leader cards: picking one in the filters makes several colors an AND for the
 * Leaders (the only cards with more than one color). Add a new Leader rarity here.
 */
export const LEADER_RARITIES: readonly (typeof RARITIES)[number][] = ['L']
/** "?" is printed on a few cards (Imu, Saint Gunko). */
export const ATTRIBUTES = [
  'Slash',
  'Strike',
  'Special',
  'Wisdom',
  'Ranged',
  '?',
] as const
export const KEYWORDS = [
  'Blocker',
  'Rush',
  'Rush: Character',
  'Double Attack',
  'Banish',
  'Unblockable',
] as const
/**
 * Reminder text printed after a keyword, the same on every card: the import drops it, the
 * card page shows it from here.
 */
export const KEYWORD_REMINDERS: Record<(typeof KEYWORDS)[number], string> = {
  Blocker:
    'After your opponent declares an attack, you may rest this card to make it the new target of the attack.',
  Rush: 'This card can attack on the turn in which it is played.',
  'Rush: Character':
    'This card can attack Characters on the turn in which it is played.',
  'Double Attack': 'This card deals 2 damage.',
  Banish:
    'When this card deals damage, the target card is trashed without activating its Trigger.',
  Unblockable: 'This card cannot be blocked.',
}
export const TIMINGS = [
  'passive',
  'onPlay',
  'whenAttacking',
  'activateMain',
  'main',
  'counter',
  'onKO',
  'endOfYourTurn',
  'onYourOpponentsAttack',
  'onBlock',
  'trigger',
] as const
export const SOURCES = ['SCRAPED', 'MANUAL'] as const

/** Fields GET /api/cards can sort on. */
export const SORT_FIELDS = [
  'id',
  'release',
  'name',
  'cost',
  'power',
  'set',
] as const

/** Default order of a card list: by set release date, then by number. */
export const DEFAULT_SORT = 'release' satisfies (typeof SORT_FIELDS)[number]

/** Most prints per page of a list. */
export const MAX_LIMIT = 100
