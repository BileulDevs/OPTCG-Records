import { KEYWORDS } from '#shared/card-values'
import type { Effect, Timing } from '#shared/schemas/card'

export type EffectSegment =
  | { text: string; bold?: true; italic?: true }
  | { tag: string; keyword: boolean }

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

// What comes before the colon of a line is the cost of the effect, in bold on the cards. A colon
// that ends the line ("Choose one:") opens a list instead.
const COST_PATTERN = /^((?:\([^)\n]*\)|\[[^\]\n]*\]|[^:([\n])+:)(?=[^\S\n]*\S)/m
// In italics on the cards. A reminder is a sentence; a name ("Mr.3(Galdino)") has two words at most.
const REMINDER_PATTERN = /(\((?:[^\s)]+ ){2}[^)]*\))/

export function effectSegments(text: string): EffectSegment[] {
  // A split on a captured group puts what it matches at the odd places.
  return text
    .split(COST_PATTERN)
    .flatMap((part, i) =>
      part
        .split(REMINDER_PATTERN)
        .flatMap((piece, j) =>
          j % 2
            ? { text: piece, italic: true as const }
            : boxedSegments(piece, i % 2 === 1),
        ),
    )
}

function boxedSegments(text: string, bold: boolean): EffectSegment[] {
  const toText = (part: string): EffectSegment =>
    bold ? { text: part, bold } : { text: part }
  const segments: EffectSegment[] = []
  let last = 0
  for (const match of text.matchAll(BOXED_PATTERN)) {
    if (match.index > last) segments.push(toText(text.slice(last, match.index)))
    const tag = match[1]!
    segments.push({ tag, keyword: KEYWORD_SET.has(tag) })
    last = match.index + match[0].length
  }
  if (last < text.length) segments.push(toText(text.slice(last)))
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
