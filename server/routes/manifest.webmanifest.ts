/** The page background of the site (--color-page), behind the opening screen and the title bar. */
const PAGE_COLOR = '#0b0c10'

const icon = (size: number, file: string, purpose: 'any' | 'maskable') => ({
  src: `/icons/${file}.png`,
  sizes: `${size}x${size}`,
  type: 'image/png',
  purpose,
})

// GET /manifest.webmanifest: lets a phone or a computer install the site as an app.
export default defineEventHandler((event) => {
  setResponseHeader(event, 'Content-Type', 'application/manifest+json')
  return {
    id: '/',
    name: useRuntimeConfig(event).public.siteName,
    start_url: '/',
    display: 'standalone',
    background_color: PAGE_COLOR,
    theme_color: PAGE_COLOR,
    icons: [
      icon(192, '192', 'any'),
      icon(512, '512', 'any'),
      // Android cuts this one to the shape of its own icons.
      icon(512, 'maskable-512', 'maskable'),
    ],
  }
})
