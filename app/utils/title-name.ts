/** Widths of the letters of the title font (Unbounded), in em, rounded up. */
const LETTER_WIDTHS: [RegExp, number][] = [
  [/[ijlI.' ()-]/, 0.34],
  [/[frt1"]/, 0.56],
  [/[mwMW]/, 1.22],
  [/[A-Z0-9]/, 0.93],
]
const OTHER_LETTER_WIDTH = 0.79

/** Width of a line in the title font, in em, to size a name that must fit a column. */
export const titleWidth = (text: string): number =>
  [...text.trim()].reduce(
    (width, letter) =>
      width +
      (LETTER_WIDTHS.find(([letters]) => letters.test(letter))?.[1] ??
        OTHER_LETTER_WIDTH),
    0,
  )
