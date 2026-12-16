import { describe, expect, it } from 'vitest'
import {
  type BlockPrint,
  blockAllowedUntil,
  blockRotation,
  standardSeason,
} from '../../shared/block-rotation'

const print = (
  code: string,
  block: string,
  extra: Partial<BlockPrint> = {},
): BlockPrint => ({
  code,
  block,
  type: 'Character',
  specialRarities: [],
  ...extra,
})

describe('standardSeason', () => {
  it('allows blocks 2 to 5 from April 2026 to March 2027', () => {
    const season = {
      from: '2026-04-01',
      until: '2027-03-31',
      blocks: [2, 3, 4, 5],
    }
    expect(standardSeason('2026-04-01')).toEqual(season)
    expect(standardSeason('2027-03-31')).toEqual(season)
  })

  it('moves to blocks 3 to 6 on April 1, 2027', () => {
    expect(standardSeason('2027-04-01').blocks).toEqual([3, 4, 5, 6])
  })
})

it('gives the last day of each block, as announced', () => {
  expect(blockAllowedUntil(1)).toBe('2026-03-31')
  expect(blockAllowedUntil(4)).toBe('2029-03-31')
})

describe('blockRotation', () => {
  const prints = [
    print('OP01-001', '1'),
    // Reprinted as block 4.
    print('OP03-008', '1'),
    print('OP03-008', '4'),
    // Not updates: an old reprint as block 2, and a trophy card.
    print('OP01-004', '1'),
    print('OP01-004', '2'),
    print('OP09-061', '3', { type: 'Leader' }),
    print('OP09-061', '4', { type: 'Leader', specialRarities: ['TROPHY'] }),
    // Reprinted as X.
    print('OP01-016', '1'),
    print('OP01-016', 'X'),
    // Manga character: exempt without a reprint, unlike an event with a manga print.
    print('OP05-119', '2', { specialRarities: ['MANGA'] }),
    print('OP09-057', '3', { type: 'Event', specialRarities: ['MANGA'] }),
    // Released as X, in a block 5 set.
    print('OP16-001', '5'),
    print('OP16-063', 'X'),
    print('PRB02-001', '3'),
  ]

  it('finds the exceptions from the prints', () => {
    expect(blockRotation(prints, '2026-12-16').exceptions).toEqual([
      { code: 'OP01-016', block: '1', treatedAs: 'X' },
      { code: 'OP03-008', block: '1', treatedAs: '4' },
      { code: 'OP05-119', block: '2', treatedAs: 'X' },
      { code: 'OP16-063', block: 'X', treatedAs: 'X' },
    ])
  })

  it('drops an updated card once its new block has left too', () => {
    const codes = (today: string) =>
      blockRotation(prints, today).exceptions.map((e) => e.code)
    expect(codes('2029-03-31')).toContain('OP03-008')
    expect(codes('2029-04-01')).not.toContain('OP03-008')
    expect(codes('2029-04-01')).toContain('OP01-016')
  })

  it('lists the sets of each block, without the reprint sets', () => {
    const { blocks } = blockRotation(prints, '2026-12-16')
    expect(blocks.map((b) => b.sets)).toEqual([
      ['OP-01', 'OP-03'],
      ['OP-05'],
      ['OP-09'],
      [],
      ['OP-16'],
    ])
  })
})
