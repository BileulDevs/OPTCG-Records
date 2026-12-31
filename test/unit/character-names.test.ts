import { describe, expect, it } from 'vitest'
import {
  findCharacter,
  groupByCharacter,
  OTHER_NAMES,
} from '../../server/utils/character-names'
import { searchKey } from '../../shared/search'

const card = (code: string, name: string, type = 'Character') => ({
  code,
  name,
  type,
})
const don = (code: string, name: string) => card(code, `DON!! (${name})`, 'DON')
const sleeve = (slug: string, character: string | null) => ({ slug, character })

/** The card numbers and the sleeves of each character, by its address. */
const shown = (...args: Parameters<typeof groupByCharacter>) =>
  Object.fromEntries(
    groupByCharacter(...args).map((c) => [c.slug, [...c.codes, ...c.sleeves]]),
  )

describe('groupByCharacter', () => {
  it('puts a card with several names on each of its characters', () => {
    expect(
      shown(
        [
          card('OP01-001', 'Edward.Newgate'),
          card('OP01-002', 'Ace & Newgate'),
          card('OP01-003', 'Ace & Sabo & Luffy', 'Leader'),
        ],
        [],
      ),
    ).toEqual({
      'edward-newgate': ['OP01-001', 'OP01-002'],
      'monkey-d-luffy': ['OP01-003'],
      'portgas-d-ace': ['OP01-002', 'OP01-003'],
      sabo: ['OP01-003'],
    })
  })

  it('gathers the spellings and the other names under one character', () => {
    const [ace, zoro] = groupByCharacter(
      [
        card('OP01-001', 'Portgas.D.Ace'),
        card('OP01-002', 'Portgas D. Ace'),
        card('OP01-003', 'Roronoa Zoro', 'Leader'),
        card('OP01-004', 'Zoro-Juurou'),
        card('OP01-005', 'Zoro & Sogeking'),
      ],
      [],
    )
    expect(ace).toMatchObject({
      name: 'Portgas.D.Ace',
      otherNames: [],
      codes: ['OP01-001', 'OP01-002'],
    })
    expect(zoro).toMatchObject({
      name: 'Roronoa Zoro',
      otherNames: ['Zoro-Juurou'],
      codes: ['OP01-003', 'OP01-004', 'OP01-005'],
    })
  })

  it('makes a character of any new name', () => {
    expect(shown([card('OP99-001', 'New One & Kin’emon')], [])).toEqual({
      kinemon: ['OP99-001'],
      'new-one': ['OP99-001'],
    })
  })

  it('finds the characters of a DON!! among the words of its name', () => {
    expect(
      shown(
        [
          card('OP01-001', 'Monkey.D.Luffy'),
          card('OP01-002', 'Nico Robin'),
          card('OP01-003', 'Charlotte Lola'),
          card('OP01-004', 'Lola'),
          don('P-DON01', 'Luffy - Championship 2024 World Final'),
          don('P-DON02', 'Kumamoto 2026 Nico Robin'),
          don('P-DON03', 'Robin & Luffy / 2nd Anniversary'),
          don('P-DON04', 'Charlotte Lola'),
          don('P-DON05', 'Someone Without A Card'),
        ],
        [],
      ),
    ).toEqual({
      'charlotte-lola': ['OP01-003', 'P-DON04'],
      lola: ['OP01-004'],
      'monkey-d-luffy': ['OP01-001', 'P-DON01', 'P-DON03'],
      'nico-robin': ['OP01-002', 'P-DON02', 'P-DON03'],
    })
  })

  it('takes neither a zodiac animal nor a tournament judge for a character', () => {
    expect(
      shown(
        [
          card('OP01-001', 'Monkey.D.Dragon'),
          card('OP01-002', 'Vinsmoke Judge'),
          don('P-DON01', 'Dragon'),
          don('P-DON02', 'Chinese Zodiac - Dragon'),
          don('P-DON03', 'Judge 2026'),
        ],
        [],
      ),
    ).toEqual({
      'monkey-d-dragon': ['OP01-001', 'P-DON01'],
      'vinsmoke-judge': ['OP01-002'],
    })
  })

  it('reads whole names only on a sleeve: not a crew, nor a ship', () => {
    expect(
      shown(
        [
          card('OP01-001', 'Monkey.D.Luffy'),
          card('OP01-002', 'Merry'),
          card('OP01-003', 'Charlotte Linlin'),
          card('OP01-004', 'Bepo'),
          card('OP01-005', 'Trafalgar Law'),
        ],
        [
          sleeve('a', 'Red ver. Monkey.D.Luffy'),
          sleeve('b', 'Monkey.D.Luffy ②'),
          sleeve('c', 'Luffy Gear 5'),
          sleeve('d', 'Law & Bepo & Nobody'),
          sleeve('e', 'Going Merry'),
          sleeve('f', 'Big Mom Pirates'),
          sleeve('g', null),
        ],
      ),
    ).toEqual({
      bepo: ['OP01-004', 'd'],
      'charlotte-linlin': ['OP01-003'],
      merry: ['OP01-002'],
      'monkey-d-luffy': ['OP01-001', 'a', 'b', 'c'],
      'trafalgar-law': ['OP01-005', 'd'],
    })
  })

  it('knows who is on a card or a sleeve whose name does not tell', () => {
    const characters = groupByCharacter(
      [
        card('EB06-026', 'Lucy'),
        card('OP07-112', 'Lucy'),
        card('OP01-001', 'Rebecca'),
        card('OP01-002', 'Gum-Gum Rain', 'Event'),
      ],
      [sleeve('promo-flame-flame-fruit-coliseum-sleeve', 'Lucy & Rebecca')],
    )
    expect(characters).toEqual([
      {
        slug: 'monkey-d-luffy',
        name: 'Monkey.D.Luffy',
        otherNames: ['Lucy', 'Luffy-Tarou', 'Gear 5', 'Nika', 'Snakeman'],
        codes: ['EB06-026'],
        sleeves: [],
      },
      {
        slug: 'rebecca',
        name: 'Rebecca',
        otherNames: [],
        codes: ['OP01-001'],
        sleeves: ['promo-flame-flame-fruit-coliseum-sleeve'],
      },
      {
        slug: 'sabo',
        name: 'Sabo',
        otherNames: ['Lucy'],
        codes: ['OP07-112'],
        sleeves: ['promo-flame-flame-fruit-coliseum-sleeve'],
      },
    ])
  })
})

describe('findCharacter', () => {
  it('knows a character by its address and by any of its names', () => {
    const [enel, zoro] = groupByCharacter(
      [card('OP01-001', 'Roronoa Zoro'), card('OP01-002', 'Enel')],
      [],
    )
    const found = (name: string) => findCharacter([enel!, zoro!], name)
    for (const name of ['roronoa-zoro', 'Roronoa Zoro', 'zoro', 'ZORO-JUUROU'])
      expect(found(name), name).toBe(zoro)
    expect(found('enel')).toBe(enel)
    expect(found('Luffy')).toBeUndefined()
    expect(found('')).toBeUndefined()
  })
})

describe('OTHER_NAMES', () => {
  it('gives a name to one character only', () => {
    const keys = Object.entries(OTHER_NAMES).flat(2).map(searchKey)
    expect(keys.filter((key, i) => keys.indexOf(key) !== i)).toEqual([])
  })
})
