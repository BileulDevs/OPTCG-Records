export default defineEventHandler((): Promise<string[]> =>
  distinctValues('artists'),
)
