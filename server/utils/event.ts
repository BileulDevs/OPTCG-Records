import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { z } from 'zod'
import { eventState } from '#shared/event-state'
import { EventCodeSchema, type EventResponse } from '#shared/schemas/card'
import type { H3Event } from 'h3'

const EVENT_SELECT = {
  code: true,
  name: true,
  startDate: true,
  endDate: true,
  location: true,
  packs: true,
  _count: { select: { cards: true } },
} as const

/**
 * A pack of an event (Event.packs): its tab name, the "obtainedFrom" of its cards and the
 * name of its visual in data/images/events; its own dates for a stage of the event.
 */
export interface EventPack {
  name: string
  from: string[]
  image?: string
  startDate?: string
  endDate?: string
}

/** The event's own packs and their prints, besides its response. */
export interface FoundEvent {
  response: EventResponse
  packs: EventPack[]
}

const day = (date: Date | null): string | null =>
  date?.toISOString().slice(0, 10) ?? null

/** Address of an image of data/images/events (an event poster, a pack), or null when not on disk. */
function eventImage(name: string): string | null {
  const dir = resolve(useRuntimeConfig().eventImagesDir)
  return existsSync(join(dir, `${name}.webp`))
    ? `/images/events/${name}.webp`
    : null
}

/** Where clause of the prints of a pack of an event. */
export function packWhere(code: string, pack: EventPack) {
  return {
    events: { some: { code } },
    obtainedFrom: { hasSome: pack.from },
  }
}

async function toFoundEvent(row: {
  code: string
  name: string
  startDate: Date | null
  endDate: Date | null
  location: string | null
  packs: unknown
  _count: { cards: number }
}): Promise<FoundEvent> {
  const startDate = day(row.startDate)
  const endDate = day(row.endDate)
  const today = day(new Date())!
  // Written by npm run seed from an export, validated there.
  const packs = row.packs as EventPack[]
  const counts = await Promise.all(
    packs.map((pack) =>
      prisma.card.count({ where: packWhere(row.code, pack) }),
    ),
  )
  return {
    packs,
    response: {
      code: row.code,
      name: row.name,
      startDate,
      endDate,
      state: eventState(startDate, endDate, today),
      location: row.location,
      cardCount: row._count.cards,
      image: eventImage(row.code),
      packs: packs.map((pack, i) => ({
        name: pack.name,
        cardCount: counts[i]!,
        image: pack.image ? eventImage(pack.image) : null,
        startDate: pack.startDate ?? null,
        endDate: pack.endDate ?? null,
        state: eventState(pack.startDate ?? null, pack.endDate ?? null, today),
      })),
    },
  }
}

/** Every event, by code: oldest season first. */
export async function listEvents(): Promise<EventResponse[]> {
  const rows = await prisma.event.findMany({
    select: EVENT_SELECT,
    orderBy: { code: 'asc' },
  })
  return (await Promise.all(rows.map(toFoundEvent))).map((e) => e.response)
}

/** The event named by the :code route parameter (400 if malformed), or a 404. */
export async function getEventOr404(event: H3Event): Promise<FoundEvent> {
  const { code } = await getValidatedRouterParams(
    event,
    z.object({ code: EventCodeSchema }).parse,
  )
  const row = await prisma.event.findUnique({
    where: { code },
    select: EVENT_SELECT,
  })
  if (!row) {
    throw createError({ statusCode: 404, message: `Event ${code} not found` })
  }
  return toFoundEvent(row)
}
