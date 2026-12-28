import { describe, expect, it } from 'vitest'
import { cardGrid, linesOf } from '../../app/utils/deck-picture'

const area = { x: 500, y: 60, width: 1300, height: 960 }

describe('picture of a deck', () => {
  it('fits any number of cards in its area, without overlap', () => {
    for (let count = 1; count <= 50; count++) {
      const boxes = cardGrid(count, area)
      expect(boxes).toHaveLength(count)
      for (const [i, box] of boxes.entries()) {
        expect(box.x).toBeGreaterThanOrEqual(area.x)
        expect(box.y).toBeGreaterThanOrEqual(area.y)
        expect(box.x + box.width).toBeLessThanOrEqual(1800.001)
        expect(box.y + box.height).toBeLessThanOrEqual(1020.001)
        const next = boxes[i + 1]
        if (next)
          expect(
            next.x >= box.x + box.width || next.y >= box.y + box.height,
          ).toBe(true)
      }
    }
  })

  it('uses the columns that show the cards the largest', () => {
    // 16 cards of a usual deck: 6 columns and 3 rows.
    expect(new Set(cardGrid(16, area).map((box) => box.x)).size).toBe(6)
    expect(cardGrid(16, area)[0]!.width).toBeGreaterThan(190)
    // As large on one row as on two.
    expect(new Set(cardGrid(3, area).map((box) => box.y)).size).toBe(1)
  })

  it('cuts a title between its words, and a word only when it is too long', () => {
    const measure = (text: string) => text.length
    expect(linesOf('Roronoa Zoro aggro', 12, measure)).toEqual([
      'Roronoa Zoro',
      'aggro',
    ])
    expect(linesOf('ロロノア・ゾロのデッキ', 5, measure)).toEqual([
      'ロロノア・',
      'ゾロのデッ',
      'キ',
    ])
    expect(linesOf('', 5, measure)).toEqual([])
  })
})
