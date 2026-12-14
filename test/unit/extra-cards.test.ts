import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { extraCards } from '../../scripts/extra-cards'

const card = {
  code: 'P-108',
  name: 'Monkey.D.Luffy',
  type: 'Character',
  rarity: 'P',
  colors: ['Green'],
  cost: 3,
  life: null,
  power: 2000,
  counter: 1000,
  attribute: ['Strike'],
  traits: ['Straw Hat Crew'],
  effectText: '[Blocker]\n[On K.O.] Set up to 2 of your DON!! cards as active.',
  trigger: null,
  block: null,
  set: 'P',
  obtainedFrom: ['Event Pack Vol. 9'],
  imageUrl:
    'https://tcgplayer-cdn.tcgplayer.com/product/709561_in_1000x1000.jpg',
  sourceUrl: 'https://www.tcgplayer.com/product/709561',
}

describe('extraCards', () => {
  it('reads the keywords and effects from the text, as MANUAL base prints', () => {
    const { cards, errors } = extraCards([card], new Set())
    expect(errors).toEqual([])
    expect(cards[0]).toMatchObject({
      code: 'P-108',
      artVariant: null,
      keywords: ['Blocker'],
      effects: [
        { timing: 'onKO', text: 'Set up to 2 of your DON!! cards as active.' },
      ],
      artists: [],
      specialRarities: ['TESTING'],
      language: 'EN',
      source: 'MANUAL',
    })
  })

  it('takes the language of a card released only in Japan', () => {
    const [jp] = extraCards([{ ...card, language: 'JP' }], new Set()).cards
    expect(jp).toMatchObject({ language: 'JP' })
  })

  it('keeps the special rarity printed on a card, before TESTING', () => {
    const [wt] = extraCards(
      [{ ...card, specialRarities: ['WT100'] }],
      new Set(),
    ).cards
    expect(wt).toMatchObject({ specialRarities: ['WT100', 'TESTING'] })
    expect(
      extraCards([{ ...card, specialRarities: ['NOPE'] }], new Set()).errors,
    ).toHaveLength(1)
  })

  it('takes a card whose image was filed by hand, without image URL', () => {
    const { imageUrl: _, ...noImage } = card
    const { cards, errors } = extraCards([noImage], new Set())
    expect(errors).toEqual([])
    expect(cards[0]).toMatchObject({ imageUrl: null })
  })

  it('rejects a number of the list, a duplicate and an invalid entry', () => {
    expect(extraCards([card], new Set(['P-108'])).errors).toEqual([
      'P-108: listed twice or already a card of the list',
    ])
    expect(extraCards([card, card], new Set()).errors).toHaveLength(1)
    expect(
      extraCards([{ ...card, code: 'P108' }], new Set()).errors[0],
    ).toMatch(/^entry 0: code /)
  })

  it('accepts data/extra-cards.json', () => {
    const raw = JSON.parse(
      readFileSync(
        fileURLToPath(new URL('../../data/extra-cards.json', import.meta.url)),
        'utf8',
      ),
    )
    expect(extraCards(raw, new Set()).errors).toEqual([])
  })
})
