import { describe, expect, it } from 'vitest'
import { eventLink } from '../../app/utils/event-link'
import type { EventResponse } from '../../shared/schemas/card'

const event = (code: string, tabs: Record<string, string[]>) => ({
  code,
  packs: Object.entries(tabs).map(
    ([name, from]) => ({ name, from }) as EventResponse['packs'][number],
  ),
})
const EVENTS = [
  event('CS-2024', {
    Regional: ['Event Pack Vol.3', 'Judge Pack Vol.2', 'Judge Pack Vol.3'],
    'World Final': ['Judge Pack Vol.3'],
  }),
  event('EP', { 'Event Pack Vol.3': ['Event Pack Vol.3'] }),
  event('FFC', {}),
]

describe('eventLink', () => {
  it('opens the tab with the fewest products, whatever the event', () => {
    expect(eventLink('Event Pack Vol.3', ['CS-2024', 'EP'], EVENTS)).toEqual({
      path: '/events/EP',
      query: { pack: 'Event Pack Vol.3' },
    })
    expect(eventLink('Judge Pack Vol.3', ['CS-2024'], EVENTS)).toEqual({
      path: '/events/CS-2024',
      query: { pack: 'World Final' },
    })
  })

  it('never opens the page of an event the card is not in', () => {
    expect(eventLink('Event Pack Vol.3', ['CS-2024'], EVENTS)).toEqual({
      path: '/events/CS-2024',
      query: { pack: 'Regional' },
    })
    expect(eventLink('Event Pack Vol.3', [], EVENTS)).toBeNull()
  })

  it('opens the event itself when no tab holds the product', () => {
    expect(eventLink('Coliseum prize', ['FFC'], EVENTS)).toEqual({
      path: '/events/FFC',
    })
  })
})
