// Who is on a card, a DON!! or a sleeve, read from its name: "Ace & Newgate" is a card of
// Portgas.D.Ace and of Edward.Newgate, "DON!! (Kumamoto 2026 Zoro)" a DON!! of Roronoa Zoro.
import { searchKey } from '#shared/search'

/** The other names of the characters. A name that is not here is a character of its own. */
export const OTHER_NAMES: Record<string, string[]> = {
  'Monkey.D.Luffy': [
    'Luffy',
    'Luffy-Tarou',
    'Luffy Gear 5',
    'Gear 5',
    'Nika',
    'Snakeman',
  ],
  'Roronoa Zoro': ['Zoro', 'Zoro-Juurou'],
  Nami: ['O-Nami'],
  Usopp: ['Sogeking', 'Uso-Hachi'],
  Sanji: ['Vinsmoke Sanji', 'San-Gorou', 'Soba Mask', 'Mr.Prince'],
  'Tony Tony.Chopper': ['Chopper', 'Chopa-Emon', 'Chopperman'],
  'Nico Robin': ['Robin', 'O-Robi', 'Ms. All Sunday'],
  Franky: ['Fra-Nosuke', 'General Franky'],
  Brook: ['Hone-Kichi'],
  'Portgas.D.Ace': ['Ace'],
  'Edward.Newgate': ['Newgate'],
  'Marshall.D.Teach': ['Blackbeard'],
  'Jesus Burgess': ['Mr.Store'],
  'Gol.D.Roger': ['Roger'],
  'Monkey.D.Garp': ['Garp'],
  'Monkey.D.Dragon': ['Dragon'],
  'Emporio.Ivankov': ['Ivankov'],
  'Bartholomew Kuma': ['Kuma'],
  'Jewelry Bonney': ['Bonney'],
  'Trafalgar Law': ['Law'],
  'Eustass"Captain"Kid': ['Kid'],
  Killer: ['Hitokiri Kamazo'],
  'Dracule Mihawk': ['Mihawk'],
  'Boa Hancock': ['Boa'],
  'Gecko Moria': ['Moria'],
  'Donquixote Doflamingo': ['Doflamingo'],
  'Donquixote Rosinante': ['Rosinante', 'Corazon'],
  Viola: ['Violet'],
  Kyros: ['One-Legged Toy Soldier'],
  'Rob Lucci': ['Lucci'],
  'Hody Jones': ['Hody'],
  'Saint Gunko': ['Gunko'],
  'Vinsmoke Reiju': ['Reiju'],
  'Charlotte Linlin': ['Linlin', 'Big Mom', 'Olin'],
  'Charlotte Katakuri': ['Katakuri'],
  'Charlotte Pudding': ['Pudding'],
  'Baron Tamago': ['Viscount Hiyoko', 'Count Niwatori'],
  King: ['Alber'],
  'Kouzuki Oden': ['Oden'],
  'Kouzuki Toki': ['Amatsuki Toki'],
  'Kouzuki Hiyori': ['Komurasaki'],
  'Kozuki Sukiyaki': ['Tenguyama Hitetsu'],
  Kikunojo: ['Okiku'],
  Denjiro: ['Kyoshirou'],
  'Kurozumi Kanjuro': ['Kanjuro'],
  Gloriosa: ['Gloriosa (Grandma Nyon)'],
  'Miss Buckingham Stussy': ['Buckin'],
  Zephyr: ['Zephyr (Navy)'],
  Minotaurus: ['Minotaur'],
  'Nefeltari Vivi': ['Vivi', 'Ms. Wednesday'],
  Igaram: ['Mr.8'],
  Crocodile: ['Mr.0', 'Mr.0(Crocodile)'],
  'Mr.1(Daz.Bonez)': ['Mr.1'],
  'Miss Doublefinger(Zala)': ['Miss Doublefinger'],
  'Mr.3(Galdino)': ['Mr.3'],
  'Miss.Goldenweek(Marianne)': ['Miss.Goldenweek'],
  'Mr.4(Babe)': ['Mr.4'],
  'Miss.MerryChristmas(Drophy)': ['Miss.MerryChristmas'],
  'Mr.5(Gem)': ['Mr.5'],
  'Miss.Valentine(Mikita)': ['Miss.Valentine'],
  "Ms. Father's Day": ["Miss.Father'sDay"],
}

/**
 * The characters of a card (by number) or a sleeve (by slug) whose name does not tell them.
 * Lucy is a disguise: Luffy's, then Sabo's.
 */
const SHOWN_ON: Record<string, string[]> = {
  'EB06-026': ['Monkey.D.Luffy'],
  'OP07-112': ['Sabo'],
  'OP15-002': ['Sabo'],
  'promo-flame-flame-fruit-coliseum-sleeve': ['Sabo', 'Rebecca'],
  // "Law & Beppo"
  'sleeve025-4': ['Trafalgar Law', 'Bepo'],
}

export interface Character {
  /** "monkey-d-luffy" */
  slug: string
  /** "Monkey.D.Luffy" */
  name: string
  /** What its cards, DON!! and sleeves also call it, its short name left out: "Nika", "Lucy". */
  otherNames: string[]
  /** The numbers of its cards and of its DON!!. */
  codes: string[]
  /** The slugs of its sleeves. */
  sleeves: string[]
}

const MAIN_NAMES = new Map(
  Object.entries(OTHER_NAMES).flatMap(([name, others]) =>
    [name, ...others].map((other) => [searchKey(other), name] as const),
  ),
)

const mainName = (name: string) => MAIN_NAMES.get(searchKey(name)) ?? name

const slugOf = (name: string) => searchKey(name).replaceAll(' ', '-')

/** "Red ver. Monkey.D.Luffy ②" → "Monkey.D.Luffy", "Ace & Newgate" → "Ace", "Newgate". */
export const namesIn = (text: string): string[] =>
  text
    .replace(/^.*\bver\.\s*/i, '')
    .split('&')
    .map((name) => name.replace(/[②-⑳]/g, '').trim())

const holdsWords = (text: string, words: string) =>
  ` ${searchKey(text)} `.includes(` ${searchKey(words)} `)

type NamedCard = { code: string; type: string; name: string }

/** By its address or any of its names: "roronoa-zoro", "Roronoa Zoro", "zoro". */
export function findCharacter<C extends Character>(
  characters: C[],
  name: string,
): C | undefined {
  const slug = slugOf(mainName(name))
  return characters.find((character) => character.slug === slug)
}

/** The characters of a card, each with the name the card gives it. */
function charactersOn({ code, type, name }: NamedCard) {
  const printed = ['Leader', 'Character'].includes(type) ? namesIn(name) : []
  const names = SHOWN_ON[code] ?? printed.map(mainName)
  return names.map((name, i) => ({ code, name, printed: printed[i] ?? name }))
}

/**
 * Every character that has a card, by name, with the DON!! and the sleeves that show it. A DON!!
 * or a sleeve makes no character by itself: many show a crew, a fruit or a pattern.
 */
export function groupByCharacter(
  cards: NamedCard[],
  sleeves: { slug: string; character: string | null }[],
): Character[] {
  const characters = [
    ...Map.groupBy(cards.flatMap(charactersOn), ({ name }) => slugOf(name)),
  ].map(([slug, group]) => {
    const { name } = group[0]!
    const names = [
      ...group.map(({ printed }) => printed),
      ...(OTHER_NAMES[name] ?? []),
    ]
    const others = [
      ...new Map(names.map((other) => [searchKey(other), other])).values(),
    ].filter((other) => !holdsWords(name, other))
    return {
      slug,
      name,
      // "Luffy Gear 5" says no more than "Gear 5".
      otherNames: others.filter(
        (other) => !others.some((o) => o !== other && holdsWords(other, o)),
      ),
      codes: [...new Set(group.map((card) => card.code))],
    }
  })

  const slugs = new Map(
    characters.flatMap(({ slug, name }) =>
      [name, ...(OTHER_NAMES[name] ?? [])].map(
        (known) => [searchKey(known), slug] as const,
      ),
    ),
  )
  // The longest first: "Charlotte Lola" is not Lola.
  const byLength = [...slugs.keys()].sort((a, b) => b.length - a.length)
  const anyName = new RegExp(`(?<= )(?:${byLength.join('|')})(?= )`, 'g')

  const dons = cards
    // The Dragon of the zodiac is not Monkey.D.Dragon.
    .filter(({ type, name }) => type === 'DON' && !name.includes('Zodiac'))
    .map(({ code, name }) => ({
      code,
      shows: (` ${searchKey(name)} `.match(anyName) ?? []).map((key) =>
        slugs.get(key),
      ),
    }))
  const dressed = sleeves.map(({ slug, character }) => ({
    slug,
    shows: (SHOWN_ON[slug] ?? namesIn(character ?? '')).map((name) =>
      slugs.get(searchKey(name)),
    ),
  }))

  return characters
    .map((character) => ({
      ...character,
      codes: [
        ...character.codes,
        ...dons
          .filter(({ shows }) => shows.includes(character.slug))
          .map(({ code }) => code),
      ],
      sleeves: dressed
        .filter(({ shows }) => shows.includes(character.slug))
        .map(({ slug }) => slug),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
}
