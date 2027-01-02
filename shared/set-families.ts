/** Families of sets in the order the lists show them, by the prefix of their codes. */
const FAMILIES = ['OP', 'EB', 'PRB', 'PEB', 'P', 'WT100', 'TR', 'ST']

/** Place of a set or of a family in the lists; a new family comes before the promos. */
export function familyRank(code: string): number {
  const rank = FAMILIES.indexOf(code.split('-')[0]!)
  return rank < 0 ? FAMILIES.indexOf('P') - 0.5 : rank
}
