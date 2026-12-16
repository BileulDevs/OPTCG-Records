// GET /api/restrictions/blocks: the block rotation of the Standard Regulation and its
// exceptions.
import type { RotationResponse } from '#shared/schemas/restrictions'

export default defineEventHandler((): Promise<RotationResponse> =>
  describeRotation(),
)
