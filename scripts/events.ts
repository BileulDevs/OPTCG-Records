// The events whose prizes and packs are cards (championship seasons, tournament series),
// kept by hand in data/events.json: code, name, dates, poster and packs of each. Their
// cards carry their code in "events" (data/extra-prints.json, data/extra-cards.json,
// data/corrections.json); npm run normalize
// rejects an unknown code, npm run import links the cards to their events.
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { EventCodeSchema } from '../shared/schemas/card.ts'

export const EVENTS_FILE = join(
  import.meta.dirname,
  '..',
  'data',
  'events.json',
)

export const EventsSchema = z
  .array(
    z.object({
      code: EventCodeSchema,
      /** As the official sets are named, for the sets page: "Championship -25-26 Season 1-". */
      name: z.string().min(1),
      /** First and last day, both included: "2026-08-01". Unknown when omitted. */
      startDate: z.iso.date().optional(),
      endDate: z.iso.date().optional(),
      /** Where it takes place; omitted for a season played in many places. */
      location: z.string().trim().min(1).optional(),
      /** Official poster of the event; crop (ffmpeg w:h:x:y) drops its frame. */
      /** Omitted while there is none. */
      image: z
        .object({
          url: z.url(),
          crop: z
            .string()
            .regex(/^\d+:\d+:\d+:\d+$/, 'expected w:h:x:y')
            .optional(),
        })
        .optional(),
      /**
       * Its packs, as tabs on its page: each named once, with the "obtainedFrom" values of its
       * cards (a winner pack goes with its pack). Omitted for an event shown as one list.
       */
      packs: z
        .array(
          z.object({
            name: z.string().min(1),
            from: z.array(z.string().min(1)).min(1),
            /** Its visual, data/images/events/<image>.webp; omitted while there is none. */
            image: EventCodeSchema.optional(),
          }),
        )
        .refine(
          (packs) => new Set(packs.map((p) => p.name)).size === packs.length,
          'each pack name once',
        )
        .optional(),
    }),
  )
  .refine(
    (events) =>
      events.every(
        (e) => !e.startDate || !e.endDate || e.startDate <= e.endDate,
      ),
    'an event ends on or after its start',
  )
  .refine(
    (events) => new Set(events.map((e) => e.code)).size === events.length,
    'each event code once',
  )
export type EventInput = z.infer<typeof EventsSchema>[number]

/** The events of the file; none without it. */
export async function readEvents(file = EVENTS_FILE): Promise<EventInput[]> {
  return existsSync(file)
    ? EventsSchema.parse(JSON.parse(await readFile(file, 'utf8')))
    : []
}
