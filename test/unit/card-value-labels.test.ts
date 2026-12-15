import { describe, expect, it } from 'vitest'
import {
  ATTRIBUTES,
  CARD_TYPES,
  KEYWORDS,
  TIMINGS,
} from '../../shared/card-values'
import { cardValueLabel } from '../../app/utils/card-value-labels'
import { translator } from './translate'

const en = translator('en')
const fr = translator('fr')

describe('cardValueLabel', () => {
  it('gives the official French terms', () => {
    expect(cardValueLabel(fr, 'type', 'Stage')).toBe('Lieu')
    expect(cardValueLabel(fr, 'attribute', 'Ranged')).toBe('Distance')
    expect(cardValueLabel(fr, 'keyword', 'Rush: Character')).toBe(
      'Initiative : Personnage',
    )
    expect(cardValueLabel(fr, 'timing', 'activateMain')).toBe(
      'Activation : Principale',
    )
  })

  it('keeps the printed English in English', () => {
    expect(cardValueLabel(en, 'keyword', 'Double Attack')).toBe('Double Attack')
    expect(cardValueLabel(en, 'timing', 'onYourOpponentsAttack')).toBe(
      "On Your Opponent's Attack",
    )
  })

  it('shows DON!! and unknown values as they are, "?" as Unknown', () => {
    expect(cardValueLabel(fr, 'type', 'DON')).toBe('DON!!')
    expect(cardValueLabel(en, 'type', 'DON')).toBe('DON!!')
    expect(cardValueLabel(fr, 'attribute', '?')).toBe('Inconnu')
    expect(cardValueLabel(en, 'attribute', '?')).toBe('Unknown')
    expect(cardValueLabel(fr, 'keyword', 'Flying')).toBe('Flying')
    expect(cardValueLabel(fr, 'timing', 'passive')).toBe('passive')
  })

  // A value added to shared/card-values.ts needs its message in both locales.
  it.each(['en', 'fr'] as const)(
    'has a %s message for every value',
    (locale) => {
      const t = translator(locale)
      const groups = {
        type: CARD_TYPES,
        attribute: ATTRIBUTES,
        keyword: KEYWORDS,
      }
      for (const [group, values] of Object.entries(groups))
        for (const value of values)
          expect(() => cardValueLabel(t, group as 'type', value)).not.toThrow()
      for (const timing of TIMINGS)
        expect(() => cardValueLabel(t, 'timing', timing)).not.toThrow()
    },
  )
})
