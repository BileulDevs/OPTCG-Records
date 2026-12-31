import { describe, expect, it } from 'vitest'
import {
  cardsBySet,
  exportName,
  imageFolders,
  parseArgs,
} from '../../scripts/export-all'

const row = (id: string, set: string, artVariant: string | null = null) => ({
  id,
  code: id.split('_')[0],
  artVariant,
  name: 'Nami',
  type: 'Character',
  rarity: 'R',
  colors: ['Red'],
  cost: 1,
  life: null,
  power: 2000,
  counter: 1000,
  attributes: ['Special'],
  traits: [],
  keywords: [],
  effects: [],
  trigger: null,
  effectText: null,
  block: null,
  sourceImageUrl: null,
  obtainedFrom: [],
  sourceUrl: null,
  setId: 1,
  searchName: 'nami',
  releasedIn: [],
  releasedAt: '2022-12-02',
  createdAt: new Date(),
  updatedAt: new Date(),
  set: { code: set },
})

describe('export-all', () => {
  it('names the folder by local time and content', () => {
    const date = new Date(2026, 11, 6, 9, 5)
    expect(exportName(false, date)).toBe('2026-12-06_09-05_database')
    expect(exportName(true, date)).toBe('2026-12-06_09-05_database-images')
  })

  it('groups cards by set in the normalized format, sorted by print id', () => {
    const bySet = cardsBySet([
      row('OP01-016_p10', 'OP-01', 'p10'),
      row('ST01-007', 'ST-01'),
      row('OP01-016_p2', 'OP-01', 'p2'),
    ])
    expect([...bySet.keys()]).toEqual(['OP-01', 'ST-01'])
    const [first] = bySet.get('OP-01')!
    expect(first).not.toHaveProperty('id')
    expect(first).not.toHaveProperty('searchName')
    expect(bySet.get('OP-01')!.map((c) => c.artVariant)).toEqual(['p2', 'p10'])
    expect(first!.set).toBe('OP-01')
  })

  it('takes the image folders from the server settings', () => {
    const folders = imageFolders({ NUXT_IMAGES_DIR: '/srv/cards' })
    expect(folders.cards).toMatch(/srv[\\/]cards$/)
    expect(folders.don).toMatch(/data[\\/]images[\\/]don$/)
  })

  it('exports the images with --images only and refuses any other option', () => {
    expect(parseArgs([])).toEqual({ images: false })
    expect(parseArgs(['--images'])).toEqual({ images: true })
    expect(() => parseArgs(['-images'])).toThrow('Unknown option -images')
  })
})
