import { KEYWORDS } from '#shared/card-values'
import type { Effect, Timing } from '#shared/schemas/card'

export type EffectSegment = { text: string } | { tag: string; keyword: boolean }

export const TIMING_TAGS: Record<Timing, string | null> = {
  passive: null,
  onPlay: 'On Play',
  whenAttacking: 'When Attacking',
  activateMain: 'Activate: Main',
  main: 'Main',
  counter: 'Counter',
  onKO: 'On K.O.',
  endOfYourTurn: 'End of Your Turn',
  onYourOpponentsAttack: "On Your Opponent's Attack",
  onBlock: 'On Block',
  trigger: 'Trigger',
}

// Bracketed terms boxed inside the text, as on the cards: the effect timings ("Your
// [On Play] effects are negated", "[Main]", "[Counter]"…), the turn tags and the keywords
// ([Blocker], [Rush]…). Other brackets are card names ("[Uta]") and stay text.
const KEYWORD_SET = new Set<string>(KEYWORDS)
const BOXED = [
  ...Object.values(TIMING_TAGS).filter((tag): tag is string => tag !== null),
  'Once Per Turn',
  'Your Turn',
  "Opponent's Turn",
  ...KEYWORDS,
]
const escape = (term: string) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const BOXED_PATTERN = new RegExp(`\\[(${BOXED.map(escape).join('|')})\\]`, 'g')

export function effectSegments(text: string): EffectSegment[] {
  const segments: EffectSegment[] = []
  let last = 0
  for (const match of text.matchAll(BOXED_PATTERN)) {
    if (match.index > last)
      segments.push({ text: text.slice(last, match.index) })
    const tag = match[1]!
    segments.push({ tag, keyword: KEYWORD_SET.has(tag) })
    last = match.index + match[0].length
  }
  if (last < text.length) segments.push({ text: text.slice(last) })
  return segments
}

export function effectTags(effect: Effect): string[] {
  return [
    effect.don ? `DON!! x${effect.don}` : null,
    effect.turn === 'yours' ? 'Your Turn' : null,
    effect.turn === 'opponents' ? "Opponent's Turn" : null,
    TIMING_TAGS[effect.timing],
    effect.oncePerTurn ? 'Once Per Turn' : null,
  ].filter((tag): tag is string => tag !== null)
}
