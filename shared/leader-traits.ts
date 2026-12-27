/** Printed instead of the type of Imu. */
const HIDDEN_TRAIT = '?'

/** A type named by a text: the braces and the word "type", since OP18-071 has a name in braces. */
const NAMED_TRAIT =
  /(?<!other than )\{([^}]+)\}(?=(?:(?:,| or| and)* \{[^}]+\})* types?\b)/g

/**
 * The types a Leader plays with: its own, then those its text names. Imu, whose type is hidden,
 * plays {Mary Geoise} and {Celestial Dragons}.
 */
export function leaderTraits(leader: {
  traits: string[]
  effectText: string | null
}): string[] {
  const cited = (leader.effectText ?? '').matchAll(NAMED_TRAIT)
  return [
    ...new Set([...leader.traits, ...[...cited].map((match) => match[1]!)]),
  ].filter((trait) => trait !== HIDDEN_TRAIT)
}
