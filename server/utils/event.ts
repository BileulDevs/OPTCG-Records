import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { z } from 'zod'
import { eventState } from '#shared/event-state'
import { EventCodeSchema, type EventResponse } from '#shared/schemas/card'
import type { H3Event } from 'h3'

const EVENT_SELECT = {
  code: true,
  kind: true,
  name: true,
  startDate: true,
  endDate: true,
  location: true,
  packs: true,
  cards: { select: { obtainedFrom: true } },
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
  releasedAt?: string
}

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

export function packWhere(code: string, pack: EventPack) {
  return {
    events: { some: { code } },
    obtainedFrom: { hasSome: pack.from },
  }
}

function toFoundEvent(row: {
  code: string
  kind: EventResponse['kind']
  name: string
  startDate: Date | null
  endDate: Date | null
  location: string | null
  packs: unknown
  cards: { obtainedFrom: string[] }[]
}): FoundEvent {
  const startDate = day(row.startDate)
  const endDate = day(row.endDate)
  const today = day(new Date())!
  // Written by npm run seed from an export, validated there.
  const packs = row.packs as EventPack[]
  return {
    packs,
    response: {
      code: row.code,
      kind: row.kind,
      name: row.name,
      startDate,
      endDate,
      state: eventState(startDate, endDate, today),
      location: row.location,
      cardCount: row.cards.length,
      image: eventImage(row.code),
      packs: packs.map((pack) => ({
        name: pack.name,
        from: pack.from,
        cardCount: row.cards.filter((card) =>
          card.obtainedFrom.some((text) => pack.from.includes(text)),
        ).length,
        image: pack.image ? eventImage(pack.image) : null,
        startDate: pack.startDate ?? null,
        endDate: pack.endDate ?? null,
        releasedAt: pack.releasedAt ?? null,
        state: eventState(pack.startDate ?? null, pack.endDate ?? null, today),
      })),
    },
  }
}

export async function listEvents(): Promise<EventResponse[]> {
  const rows = await prisma.event.findMany({
    select: EVENT_SELECT,
    orderBy: { code: 'asc' },
  })
  return rows.map((row) => toFoundEvent(row).response)
}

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
