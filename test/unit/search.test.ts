import { describe, expect, it } from 'vitest'
import { idPrefix, searchKey } from '../../shared/search'

describe('searchKey', () => {
  it.each([
    ['Roronoa Zoro', 'roronoa zoro'],
    ['Monkey.D.Luffy', 'monkey d luffy'],
    ['Eustass"Captain"Kid', 'eustass captain kid'],
    ["I'm invincible", 'im invincible'],
    ['You Need Me, Don’t You?!!♡', 'you need me dont you'],
    ['Pokémon  Ça', 'pokemon ca'],
    ['!!!', ''],
  ])('%s → %s', (text, key) => {
    expect(searchKey(text)).toBe(key)
  })
})

describe('idPrefix', () => {
  it.each([
    ['OP01-006', 'OP01-006'],
    ['op01-00', 'OP01-00'],
    ['OP01', 'OP01'],
    ['P-001', 'P-001'],
    ['OP01-006_p10', 'OP01-006_p10'],
    ['op01 006 r', 'OP01-006_r'],
    ['OP06-118_p1-FR', 'OP06-118_p1-FR'],
    ['OP17-DON01', 'OP17-DON01'],
  ])('%s starts the ids %s', (text, prefix) => {
    expect(idPrefix(searchKey(text))).toBe(prefix)
  })

  it.each(['zoro', 'p', 'monkey d luffy', 'gum gum', 'a'])(
    '%s is a name, not an id',
    (text) => {
      expect(idPrefix(searchKey(text))).toBeNull()
    },
  )
})
