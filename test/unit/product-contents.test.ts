import { describe, expect, it } from 'vitest'
import { productContents } from '../../app/utils/product-contents'

describe('productContents', () => {
  it.each([
    [
      '2 boosters OP-12, 1 booster OP15-EB04, 2 cartes promo',
      '2 OP-12 boosters, 1 OP15-EB04 booster, 2 promo cards',
      'OP-12 2パック、OP15-EB04 1パック、プロモカード2枚',
    ],
    [
      '2 boosters OP-10, 1 carte DON!! (2 versions : Gol.D.Roger ou Monkey.D.Luffy)',
      '2 OP-10 boosters, 1 DON!! card (2 versions: Gol.D.Roger or Monkey.D.Luffy)',
      'OP-10 2パック、DON!!カード1枚（全2種：Gol.D.Roger／Monkey.D.Luffy）',
    ],
    [
      '1 mini case (6 versions), 1 carte promo (6 versions), 2 boosters OP-17',
      '1 mini case (6 versions), 1 promo card (6 versions), 2 OP-17 boosters',
      'ミニケース1個（全6種）、プロモカード1枚（全6種）、OP-17 2パック',
    ],
    [
      '4 boosters tirés au hasard parmi OP-01 à OP-05, 1 carte promo',
      '4 boosters drawn at random from OP-01 to OP-05, 1 promo card',
      'OP-01～OP-05からランダムで4パック、プロモカード1枚',
    ],
    [
      '2 cartes promo. Exclusivité Amérique du Nord, prévente au ONE PIECE DAY de Dallas.',
      '2 promo cards. North America only, presale at ONE PIECE DAY in Dallas.',
      'プロモカード2枚。北米限定、ダラスのONE PIECE DAYで先行販売。',
    ],
  ])('translates "%s"', (french, english, japanese) => {
    expect(productContents(french, 'fr')).toBe(french)
    expect(productContents(french, 'en')).toBe(english)
    expect(productContents(french, 'ja')).toBe(japanese)
  })

  it('keeps what it does not know', () => {
    expect(productContents('1 tapis de jeu', 'en')).toBe('1 tapis de jeu')
  })
})
