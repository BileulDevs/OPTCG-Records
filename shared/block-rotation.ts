// The block rotation of the Standard Regulation, computed from the cards. Each card prints
// a block number; every April 1 the oldest block leaves Standard tournaments. The Extra
// Regulation has no rotation.

/** The announcement of the system, and the official list of exceptions. */
export const BLOCK_RULES_URL = 'https://en.onepiece-cardgame.com/topics/013.php'
export const BLOCK_EXCEPTIONS_URL =
  'https://en.onepiece-cardgame.com/rules/blockicon-card/'

/** Blocks allowed in a season, on top of block X. */
const BLOCKS_PER_SEASON = 4
/** Block 1 left on April 1, 2026, block 2 leaves in 2027, and so on. */
const YEAR_BEFORE_BLOCK_1_LEFT = 2025
/**
 * Bandai updates the block of reprinted cards since block 4. Older reprints with another
 * number (the 1st Anniversary Set prints 2 on block 1 cards) are not on its list.
 */
const FIRST_UPDATED_BLOCK = 4
/** Sets listed under their block: not the reprint sets (PRB), which mix several. */
const SET_OF_CODE = /^(OP|EB|ST)(\d{2})-/

/** Last day a block is allowed in Standard: 2 → "2027-03-31". */
export function blockAllowedUntil(block: number): string {
  return `${YEAR_BEFORE_BLOCK_1_LEFT + block}-03-31`
}

export interface StandardSeason {
  /** First and last days, both included. */
  from: string
  until: string
  /** Block numbers allowed, oldest first. */
  blocks: number[]
}

/** The Standard season of a day ("2026-12-16"): it runs from April 1 to March 31. */
export function standardSeason(today: string): StandardSeason {
  const year = Number(today.slice(0, 4))
  const start = today.slice(5) >= '04-01' ? year : year - 1
  const oldest = start - YEAR_BEFORE_BLOCK_1_LEFT + 1
  return {
    from: `${start}-04-01`,
    until: `${start + 1}-03-31`,
    blocks: Array.from({ length: BLOCKS_PER_SEASON }, (_, i) => oldest + i),
  }
}

/** What the rotation needs of a print. */
export interface BlockPrint {
  code: string
  type: string
  block: string | null
  specialRarities: string[]
}

export interface BlockException {
  code: string
  /** Oldest block printed on the card: "1", or "X" when it was released as such. */
  block: string
  /** Block it counts as, in every print: "X" never rotates, "4" leaves with block 4. */
  treatedAs: string
}

export interface BlockRotation {
  season: StandardSeason
  /** Every block released up to this season, oldest first, with its sets. */
  blocks: { block: number; allowedUntil: string; sets: string[] }[]
  /** Cards still legal once the block they were released in has left. */
  exceptions: BlockException[]
}

/** A Super Parallel (manga) character is exempt whatever it prints, like a block X print. */
const isBlockX = (print: BlockPrint): boolean =>
  print.block === 'X' ||
  (print.type === 'Character' && print.specialRarities.includes('MANGA'))

/** The block a reprint moves its card to, 0 for none: a trophy card does not count. */
const updatedBlock = (print: BlockPrint): number => {
  const block = Number(print.block)
  return block >= FIRST_UPDATED_BLOCK &&
    !print.specialRarities.includes('TROPHY')
    ? block
    : 0
}

/**
 * The rotation on a day, from every print. A reprint with an updated block counts for all
 * the prints of its card: the older ones are legal again.
 */
export function blockRotation(
  prints: BlockPrint[],
  today: string,
): BlockRotation {
  const season = standardSeason(today)
  const oldest = season.blocks[0]!
  const byCode = Map.groupBy(prints, (p) => p.code)
  const setsByBlock = new Map<number, Set<string>>()
  const exceptions: BlockException[] = []

  for (const [code, list] of byCode) {
    const numbers = list.map((p) => Number(p.block)).filter((n) => n > 0)
    const first = Math.min(...numbers)
    const newest = Math.max(
      ...list.filter((p) => p.block !== 'X').map(updatedBlock),
    )
    const set = SET_OF_CODE.exec(code)
    if (set && numbers.length) {
      const sets = setsByBlock.get(first) ?? new Set()
      setsByBlock.set(first, sets.add(`${set[1]}-${set[2]}`))
    }
    const x = list.some(isBlockX)
    if (x || (newest > first && newest >= oldest)) {
      exceptions.push({
        code,
        block: numbers.length ? String(first) : 'X',
        treatedAs: x ? 'X' : String(newest),
      })
    }
  }

  return {
    season,
    blocks: Array.from({ length: season.blocks.at(-1)! }, (_, i) => ({
      block: i + 1,
      allowedUntil: blockAllowedUntil(i + 1),
      sets: [...(setsByBlock.get(i + 1) ?? [])].sort(),
    })),
    exceptions: exceptions.sort((a, b) => a.code.localeCompare(b.code)),
  }
}
