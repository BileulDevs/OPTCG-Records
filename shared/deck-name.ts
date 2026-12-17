const NAME_LENGTH = 60

/** The name of a list, from its field or its link: on one line, and short. */
export function cleanName(value: string): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, NAME_LENGTH).trim()
}
