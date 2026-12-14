import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { EventsSchema, readEvents } from '../../scripts/events'
import { eventState } from '../../shared/event-state'

const event = {
  code: 'CS-2024',
  name: 'Championship -2024-',
  image: { url: 'https://en.onepiece-cardgame.com/poster.png' },
}

describe('EventsSchema', () => {
  it('accepts data/events.json', async () => {
    const events = await readEvents()
    expect(events.length).toBeGreaterThan(0)
  })

  it('rejects a malformed code and a code listed twice', () => {
    expect(
      EventsSchema.safeParse([{ ...event, code: 'cs-2024' }]).success,
    ).toBe(false)
    expect(EventsSchema.safeParse([event, event]).success).toBe(false)
    expect(
      EventsSchema.safeParse([
        { ...event, startDate: '2024-05-01', endDate: '2024-04-30' },
      ]).success,
    ).toBe(false)
    expect(
      EventsSchema.safeParse([{ ...event, startDate: '2024-5-1' }]).success,
    ).toBe(false)
  })

  it('accepts packs, each named once and taken from at least one source', () => {
    const pack = { name: 'Vol.1', from: ['Tournament Pack Vol.1'] }
    expect(EventsSchema.safeParse([{ ...event, packs: [pack] }]).success).toBe(
      true,
    )
    expect(
      EventsSchema.safeParse([{ ...event, packs: [pack, pack] }]).success,
    ).toBe(false)
    expect(
      EventsSchema.safeParse([
        { ...event, packs: [{ name: 'Vol.1', from: [] }] },
      ]).success,
    ).toBe(false)
  })

  it('reads no event from a missing file', async () => {
    const missing = fileURLToPath(new URL('./no-events.json', import.meta.url))
    expect(await readEvents(missing)).toEqual([])
  })
})

describe('eventState', () => {
  it('is ongoing from the first to the last day, both included', () => {
    const state = (today: string) =>
      eventState('2026-08-01', '2027-01-31', today)
    expect(state('2026-07-31')).toBe('upcoming')
    expect(state('2026-08-01')).toBe('ongoing')
    expect(state('2027-01-31')).toBe('ongoing')
    expect(state('2027-02-01')).toBe('ended')
  })

  it('is unknown while a date is', () => {
    expect(eventState(null, '2027-01-31', '2026-12-08')).toBeNull()
    expect(eventState('2026-08-01', null, '2026-12-08')).toBeNull()
  })
})
