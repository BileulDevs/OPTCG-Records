export default defineEventHandler((event) =>
  openApiDocument(
    getRequestURL(event).origin,
    useRuntimeConfig(event).public.siteName,
  ),
)
