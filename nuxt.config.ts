import tailwindcss from '@tailwindcss/vite'

/** How long an API response is served from the cache before being refreshed (seconds). */
const API_CACHE_SECONDS = 3600

/** Memory of the cached responses: beyond, the least recently read leave. */
const CACHE_MAX_BYTES = 64 * 1024 * 1024
/** Above the number of cards and sets: the size is what limits the cache. */
const CACHE_MAX_ENTRIES = 20_000

/**
 * Browser cache of the fixed files in public/ (logo, link preview image, card backs,
 * attribute icons, hero video). Their names never change: a replaced file can take up to 7 days to show for a
 * returning visitor, unless it gets a new name.
 */
const STATIC_CACHE = { 'Cache-Control': 'public, max-age=604800' }

/**
 * Security headers on every response. Nuxt's inline payload scripts need 'unsafe-inline' in the
 * CSP (or nonces). HSTS is ignored over plain HTTP, so it is safe locally.
 */
const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "media-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
}

export default defineNuxtConfig({
  // @nuxt/fonts self-hosts the families named in the CSS (no request to Google at runtime).
  modules: ['@nuxt/eslint', '@nuxt/fonts', '@nuxtjs/i18n'],
  // Interface text and set names in i18n/locales/<code>.json; card data stays in English
  // (its own `language` field). URLs carry no locale: the first visit follows the browser, then the
  // choice is kept in a cookie. Add a language: a file in i18n/locales and an entry here.
  i18n: {
    strategy: 'no_prefix',
    defaultLocale: 'en',
    locales: [
      { code: 'en', language: 'en-US', name: 'English', file: 'en.json' },
      { code: 'fr', language: 'fr-FR', name: 'Français', file: 'fr.json' },
      { code: 'ja', language: 'ja-JP', name: '日本語', file: 'ja.json' },
    ],
    vueI18n: './i18n.config.ts',
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'i18n_locale',
      fallbackLocale: 'en',
      redirectOn: 'root',
    },
  },
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },
  app: {
    pageTransition: { name: 'page', mode: 'out-in' },
    head: {
      // Pages set their own title and description (app/composables/usePageSeo.ts); the site name,
      // lang attribute and og:locale come from app/composables/useSiteHead.ts.
      meta: [
        { property: 'og:type', content: 'website' },
        // Installed on an iPhone: a dark bar behind the clock, like the page under it.
        { name: 'apple-mobile-web-app-status-bar-style', content: 'black' },
      ],
      link: [
        { rel: 'icon', href: '/favicon.ico?v=2', sizes: '16x16 32x32 48x48' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png?v=2' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
      ],
    },
  },
  runtimeConfig: {
    // Token of the admin API (NUXT_ADMIN_TOKEN), server-only; empty keeps /api/admin closed.
    adminToken: '',
    // Folder of the card images, relative to the working directory.
    // Override with NUXT_IMAGES_DIR; on a server, a persistent volume.
    imagesDir: 'data/images/cards',
    // DON!! images (not in git); NUXT_DON_IMAGES_DIR.
    donImagesDir: 'data/images/don',
    // Product image of each set; NUXT_SET_IMAGES_DIR.
    setImagesDir: 'data/images/sets',
    // Poster of each event; NUXT_EVENT_IMAGES_DIR.
    eventImagesDir: 'data/images/events',
    // Sleeve art, put by hand; NUXT_SLEEVE_IMAGES_DIR.
    sleeveImagesDir: 'data/images/sleeves',
    public: {
      // Name shown everywhere on the site and in the API documentation; NUXT_PUBLIC_SITE_NAME.
      siteName: 'OPTCG Records',
      // Public repository, linked for the source code and the issues; NUXT_PUBLIC_REPO_URL.
      repoUrl: 'https://github.com/BileulDevs/OPTCG-Records',
      // Public address for canonical URLs, link previews and the sitemap (NUXT_PUBLIC_SITE_URL).
      // Empty uses the request's, as in development; $production below sets it.
      siteUrl: '',
    },
    // Requests per client IP and window on /api (server/middleware/rate-limit.ts).
    // Override with NUXT_RATE_LIMIT_MAX, NUXT_RATE_LIMIT_ADMIN_MAX, NUXT_RATE_LIMIT_WINDOW_SECONDS;
    // NUXT_RATE_LIMIT_TRUST_PROXY=true reads the IP from X-Forwarded-For (behind a CDN or proxy only).
    rateLimit: {
      max: 120,
      adminMax: 20,
      windowSeconds: 60,
      trustProxy: false,
    },
  },
  $production: {
    runtimeConfig: { public: { siteUrl: 'https://optcgrecords.com' } },
  },
  nitro: {
    // Gzip and brotli copies of _nuxt/ and public/ files, built once and served by Nitro.
    // Pages and API responses are dynamic: the reverse proxy compresses them.
    compressPublicAssets: true,
    // Every filter and search is an entry of its own, never removed by the default storage.
    // Builds only: in development the cache is on disk (.nuxt/cache).
    storage: {
      cache: {
        driver: 'lruCache',
        max: CACHE_MAX_ENTRIES,
        maxSize: CACHE_MAX_BYTES,
      },
    },
  },
  routeRules: {
    '/**': { headers: SECURITY_HEADERS },
    '/logo.svg': { headers: STATIC_CACHE },
    '/favicon.ico': { headers: STATIC_CACHE },
    '/apple-touch-icon.png': { headers: STATIC_CACHE },
    '/icons/**': { headers: STATIC_CACHE },
    '/og.jpg': { headers: STATIC_CACHE },
    '/images/backs/**': { headers: STATIC_CACHE },
    '/images/attributes/**': { headers: STATIC_CACHE },
    '/videos/**': { headers: STATIC_CACHE },
    // Card data rarely changes: cache API responses (ETag, Cache-Control,
    // stale-while-revalidate; errors are never cached) and open them to any origin.
    // A change in the database is visible after at most API_CACHE_SECONDS.
    // Browsers revalidate every time (server/plugins/api-cache-control.ts).
    '/api/**': { swr: API_CACHE_SECONDS, cors: true },
    // Built from the request host for its curl examples; the route cache hides that header.
    '/api/openapi.json': { cache: false },
    // About 8,000 URLs rebuilt from the database: refreshed like the API.
    '/sitemap.xml': { cache: { maxAge: API_CACHE_SECONDS } },
    // Must reflect the current state for monitoring.
    '/api/health': { cache: false },
    // Admin answers depend on the token.
    '/api/admin/**': { cache: false },
  },
  hooks: {
    // API errors first (server/error.ts), then Nuxt's own handler for the pages.
    'nitro:config'(config) {
      config.errorHandler = [
        '~~/server/error',
        ...[config.errorHandler ?? []].flat(),
      ]
    },
  },
})
