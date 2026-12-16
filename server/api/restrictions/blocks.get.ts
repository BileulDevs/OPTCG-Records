import type { RotationResponse } from '#shared/schemas/restrictions'

export default defineEventHandler((): Promise<RotationResponse> =>
  describeRotation(),
)
