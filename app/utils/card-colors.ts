import type { COLORS } from '#shared/card-values'

export const COLOR_CLASSES: Record<(typeof COLORS)[number], string> = {
  Red: 'bg-op-red',
  Green: 'bg-op-green',
  Blue: 'bg-op-blue',
  Purple: 'bg-op-purple',
  Black: 'bg-op-black',
  Yellow: 'bg-op-yellow',
}

export const COLOR_VALUES: Record<(typeof COLORS)[number], string> = {
  Red: 'var(--color-op-red)',
  Green: 'var(--color-op-green)',
  Blue: 'var(--color-op-blue)',
  Purple: 'var(--color-op-purple)',
  Black: 'var(--color-op-black)',
  Yellow: 'var(--color-op-yellow)',
}

/** For a mark on the page: the black of the cards is lost on a dark background. */
export const lightColor = (color: (typeof COLORS)[number]): string =>
  color === 'Black' ? 'var(--color-faint)' : COLOR_VALUES[color]

/** Background and text of the cost of a card, in its color. */
export function costClass(card: { colors: (typeof COLORS)[number][] }): string {
  const color = card.colors[0]
  if (!color) return 'bg-line text-shell'
  const text = color === 'Yellow' ? 'text-on-yolk' : 'text-white'
  return `${COLOR_CLASSES[color]} ${text}`
}
