/** Where an event stands on a given day: its state is computed, never stored. */
export const EVENT_STATES = ['upcoming', 'ongoing', 'ended'] as const
export type EventState = (typeof EVENT_STATES)[number]

/**
 * State of an event on a day, from its first and last days ("2026-08-01", both included);
 * null while a date is unknown. ISO dates compare as text.
 */
export function eventState(
  startDate: string | null,
  endDate: string | null,
  today: string,
): EventState | null {
  if (!startDate || !endDate) return null
  if (today < startDate) return 'upcoming'
  return today > endDate ? 'ended' : 'ongoing'
}
