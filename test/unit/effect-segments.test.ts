import { describe, expect, it } from 'vitest'
import { effectSegments } from '../../app/utils/effects'

describe('effectSegments', () => {
  it('boxes [Trigger] inside the text', () => {
    expect(
      effectSegments('Characters with a [Trigger] gain +3000 power.'),
    ).toEqual([
      { text: 'Characters with a ' },
      { tag: 'Trigger', keyword: false },
      { text: ' gain +3000 power.' },
    ])
  })

  it('boxes keywords as keywords and leaves card names as text', () => {
    expect(effectSegments('[Uta] gains [Blocker].')).toEqual([
      { text: '[Uta] gains ' },
      { tag: 'Blocker', keyword: true },
      { text: '.' },
    ])
  })

  it('boxes the effect timings and turn tags named in the text', () => {
    expect(effectSegments('Your [On Play] effects are negated.')).toEqual([
      { text: 'Your ' },
      { tag: 'On Play', keyword: false },
      { text: ' effects are negated.' },
    ])
    expect(
      effectSegments("[Counter] [Once Per Turn] on [Opponent's Turn]"),
    ).toEqual([
      { tag: 'Counter', keyword: false },
      { text: ' ' },
      { tag: 'Once Per Turn', keyword: false },
      { text: ' on ' },
      { tag: "Opponent's Turn", keyword: false },
    ])
  })

  it('puts the cost of an effect in bold, up to its colon', () => {
    expect(
      effectSegments('If your Leader is [Uta], you may rest it: Draw 1 card.'),
    ).toEqual([
      { text: 'If your Leader is [Uta], you may rest it:', bold: true },
      { text: ' Draw 1 card.' },
    ])
    expect(effectSegments('[Main] DON!! −1: Draw 1 card.')).toEqual([
      { tag: 'Main', keyword: false },
      { text: ' DON!! −1:', bold: true },
      { text: ' Draw 1 card.' },
    ])
  })

  it('puts the reminder within a cost in italics, not in bold', () => {
    expect(
      effectSegments(
        'DON!! −1 (You may return it.) You may rest this Stage: Draw 1.',
      ),
    ).toEqual([
      { text: 'DON!! −1 ', bold: true },
      { text: '(You may return it.)', italic: true },
      { text: ' You may rest this Stage:', bold: true },
      { text: ' Draw 1.' },
    ])
  })

  it('puts a reminder in italics, not a name in parentheses', () => {
    expect(
      effectSegments('Gains [Rush].\n(This card can attack at once.)'),
    ).toEqual([
      { text: 'Gains ' },
      { tag: 'Rush', keyword: true },
      { text: '.\n' },
      { text: '(This card can attack at once.)', italic: true },
    ])
    expect(
      effectSegments('Play [Mr.3(Galdino)] or [Gloriosa (Grandma Nyon)].'),
    ).toEqual([{ text: 'Play [Mr.3(Galdino)] or [Gloriosa (Grandma Nyon)].' }])
  })

  it('takes no list of choices nor colon within a tag for a cost', () => {
    const list = 'You may trash 1 card: Choose one:\n• Draw 1 card.'
    expect(effectSegments(list)).toEqual([
      { text: 'You may trash 1 card:', bold: true },
      { text: ' Choose one:\n• Draw 1 card.' },
    ])
    expect(effectSegments('Choose one:\n• Draw 1 card.')).toEqual([
      { text: 'Choose one:\n• Draw 1 card.' },
    ])
    expect(effectSegments('This gains [Rush: Character].')).not.toContainEqual(
      expect.objectContaining({ bold: true }),
    )
  })

  it('keeps text without boxed terms whole', () => {
    expect(effectSegments('Draw 1 card.')).toEqual([{ text: 'Draw 1 card.' }])
  })
})
