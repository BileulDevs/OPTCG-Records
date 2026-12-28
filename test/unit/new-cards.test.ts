import { describe, expect, it } from 'vitest'
import { newCards } from '../../app/utils/new-cards'

const card = (id: string) => ({
  id,
  type: id.includes('DON') ? ('DON' as const) : ('Character' as const),
  artVariant: id.split('_')[1] ?? null,
})
const ids = (prints: string[], bases: string[], count: number) =>
  newCards(prints.map(card), bases.map(card), count).map((c) => c.id)

describe('newCards', () => {
  it('keeps the new arts at their place, and lists no card twice', () => {
    expect(
      ids(
        ['WTL-002', 'P-DON127', 'P-112_p3', 'EB06-043'],
        ['WTL-002', 'P-DON127', 'EB06-043', 'EB06-031'],
        4,
      ),
    ).toEqual(['WTL-002', 'P-DON127', 'P-112_p3', 'EB06-043'])
  })

  it('completes with base cards when the last prints are finishes of a DON!!', () => {
    expect(
      ids(
        ['EB06-043', 'PRB01-DON13_p2', 'PRB02-DON21_p2'],
        ['EB06-043', 'EB06-031', 'EB06-026'],
        3,
      ),
    ).toEqual(['EB06-043', 'EB06-031', 'EB06-026'])
  })
})
