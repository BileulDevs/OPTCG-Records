import { describe, expect, it } from 'vitest'
import { titleLines, titleWidth } from '../../app/utils/title-name'

describe('titleLines', () => {
  it.each([
    ['Monkey.D.Luffy', ['Monkey.D.', 'Luffy'], 'Luffy'],
    ['Roronoa Zoro', ['Roronoa ', 'Zoro'], 'Zoro'],
    ['Eustass"Captain"Kid', ['Eustass"Captain"', 'Kid'], 'Kid'],
    ['Mr.3(Galdino)', ['Mr.3', '(Galdino)'], 'Mr.3'],
    ['Miss.Valentine(Mikita)', ['Miss.', 'Valentine', '(Mikita)'], 'Valentine'],
    ['Nami', ['Nami'], 'Nami'],
    ['Mr. 9', ['Mr. 9'], 'Mr. 9'],
    ['LittleOars Jr.', ['LittleOars Jr.'], 'LittleOars Jr.'],
    ['Vander Decken IX', ['Vander ', 'Decken IX'], 'Decken IX'],
    ['Outlook III', ['Outlook III'], 'Outlook III'],
  ])('cuts %s', (name, texts, main) => {
    const lines = titleLines(name)
    expect(lines.map(({ text }) => text)).toEqual(texts)
    expect(lines.filter(({ isMain }) => isMain)).toEqual([
      { text: main, isMain: true },
    ])
  })
})

describe('titleWidth', () => {
  it('counts the letters, not the spaces around them', () => {
    expect(titleWidth('Roronoa ')).toBe(titleWidth('Roronoa'))
    expect(titleWidth('Mom')).toBeGreaterThan(titleWidth('Lil'))
  })
})
