import type { CharacterItem } from '#shared/schemas/character'

export default defineEventHandler((): Promise<CharacterItem[]> =>
  listCharacters(),
)
