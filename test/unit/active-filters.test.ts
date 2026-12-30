import { describe, expect, it, vi } from 'vitest'
import { queryValues } from '../../app/utils/query'
import { cardValueLabel } from '../../app/utils/card-value-labels'
import { translator } from './translate'

// Nuxt auto-imports these in the app; the unit test provides them.
vi.stubGlobal('queryValues', queryValues)
vi.stubGlobal('cardValueLabel', cardValueLabel)
const { activeFilters } = await import('../../app/utils/active-filters')
const t = translator('fr')

describe('activeFilters', () => {
  it('gives one labelled chip per value, sort and page left out', () => {
    const chips = activeFilters(
      {
        q: 'luffy',
        color: ['Red', 'Blue'],
        type: ['DON', 'Character'],
        attribute: 'Slash',
        costMin: '3',
        timing: 'onPlay',
        keyword: 'Blocker',
        sort: 'power',
        page: '2',
        artist: 'Oda',
        character: 'Nami',
      },
      t,
    )
    expect(chips.map((c) => c.label)).toEqual([
      '« luffy »',
      'Rouge',
      'Bleu',
      'DON!!',
      'Personnage',
      'Tranche',
      'Coût ≥ 3',
      'Jouée',
      'Bloqueur',
      'Illustrateur : Oda',
      'Personnage : Nami',
    ])
  })

  it('names a trait in the interface language but keeps its English value', () => {
    const [chip] = activeFilters({ trait: 'Straw Hat Crew' }, t, (trait) =>
      trait === 'Straw Hat Crew' ? 'Équipage de Chapeau de paille' : trait,
    )
    expect(chip!.label).toContain('Équipage de Chapeau de paille')
    expect(chip!.key).toBe('trait=Straw Hat Crew')
  })

  it('removes only its own value and resets the page', () => {
    const [red] = activeFilters(
      {
        color: 'Red,Blue',
        sort: 'power',
        page: '4',
      },
      t,
    )
    expect(red!.query).toEqual({ color: ['Blue'], sort: ['power'] })
  })
})
