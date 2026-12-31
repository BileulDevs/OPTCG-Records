import type { CharacterResponse } from '#shared/schemas/character'

export default defineEventHandler((event): Promise<CharacterResponse> =>
  getCharacterOr404(event),
)
