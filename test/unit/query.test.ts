import { describe, expect, it } from 'vitest'
import {
  catalogueQuery,
  queryValues,
  withoutEmptyParams,
} from '../../app/utils/query'

describe('queryValues', () => {
  it('splits a list on commas or repetition', () => {
    expect(queryValues({ color: 'Red,Green' }, 'color')).toEqual([
      'Red',
      'Green',
    ])
    expect(queryValues({ color: ['Red', 'Green'] }, 'color')).toEqual([
      'Red',
      'Green',
    ])
  })

  it('keeps the commas of free text: only repetition makes a list', () => {
    expect(queryValues({ artist: 'Aidle Co., Ltd.' }, 'artist')).toEqual([
      'Aidle Co., Ltd.',
    ])
    expect(
      queryValues({ trait: ['Straw Hat Crew', 'Land of Wano'] }, 'trait'),
    ).toEqual(['Straw Hat Crew', 'Land of Wano'])
    expect(queryValues({ q: 'monkey, d' }, 'q')).toEqual(['monkey, d'])
  })
})

describe('catalogueQuery', () => {
  it('asks for the last cards added when the address has no sort', () => {
    const latest = { sort: 'added', order: 'desc' }
    expect(catalogueQuery({ color: 'Red' })).toEqual({
      color: 'Red',
      ...latest,
    })
    expect(catalogueQuery({ sort: '', order: '' })).toEqual(latest)
    expect(catalogueQuery({ order: 'asc' })).toEqual({
      ...latest,
      order: 'asc',
    })
  })

  it('leaves the sort of the address and the order of a set to the API', () => {
    for (const query of [{ sort: 'cost' }, { set: 'OP-17' }])
      expect(catalogueQuery(query)).toEqual(query)
  })
})

describe('withoutEmptyParams', () => {
  it('drops the empty parameters and keeps the others in order', () => {
    expect(
      withoutEmptyParams(
        'http://localhost:3000/api/cards?page=1&rarity=&color=Red&sort=id',
      ),
    ).toBe('http://localhost:3000/api/cards?page=1&color=Red&sort=id')
  })

  it('keeps a list value and a relative URL as they are', () => {
    expect(withoutEmptyParams('/api/cards?rarity=SEC%2CSP+CARD&q=')).toBe(
      '/api/cards?rarity=SEC%2CSP+CARD',
    )
    expect(withoutEmptyParams('/api/sets')).toBe('/api/sets')
  })
})
