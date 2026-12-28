import type { MaybeRefOrGetter } from 'vue'

export interface PageSeo {
  /** Page title, without the site name (added by the title template). */
  title: string
  /** Search result snippet, cut to about 160 characters. */
  description: string
  /** Absolute or site-relative image for link previews. */
  image?: string | null
  imageSize?: { width: number; height: number }
}

const DESCRIPTION_LENGTH = 160

export const PREVIEW_SIZE = { width: 1200, height: 630 }
/** Link previews are cached by address: raise the number when the picture changes. */
const DEFAULT_IMAGE = '/og.jpg?v=2'

/** Public address of the site: NUXT_PUBLIC_SITE_URL, else the address of the request. */
export function useSiteUrl(): string {
  const configured = useRuntimeConfig().public.siteUrl
  return (configured || useRequestURL().origin).replace(/\/$/, '')
}

export function shorten(text: string, max = DESCRIPTION_LENGTH): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (flat.length <= max) return flat
  return `${flat.slice(0, max - 1).replace(/\s+\S*$/, '')}…`
}

/**
 * The canonical URL keeps only the query parameters that change the content, and no slash at the
 * end: the site answers with and without it.
 */
export function usePageSeo(seo: MaybeRefOrGetter<PageSeo>): void {
  const site = useSiteUrl()
  const route = useRoute()
  const meta = computed(() => toValue(seo))
  const url = computed(() => {
    const kept = new URLSearchParams()
    for (const key of ['variant', 'page']) {
      const value = queryValue(route.query, key)
      if (value && !(key === 'page' && value === '1')) kept.set(key, value)
    }
    const query = kept.toString()
    const path = route.path.replace(/(.)\/$/, '$1')
    return `${site}${path}${query ? `?${query}` : ''}`
  })
  const { siteName } = useRuntimeConfig().public
  const { t } = useI18n()
  const isDefault = computed(() => !meta.value.image)
  const image = computed(() => {
    const src = meta.value.image || DEFAULT_IMAGE
    return src.startsWith('/') ? `${site}${src}` : src
  })

  const size = computed(() =>
    isDefault.value ? PREVIEW_SIZE : meta.value.imageSize,
  )

  useSeoMeta({
    title: () => meta.value.title,
    description: () => shorten(meta.value.description),
    ogTitle: () => meta.value.title,
    ogDescription: () => shorten(meta.value.description),
    ogUrl: () => url.value,
    ogImage: () => image.value,
    ogImageWidth: () => size.value?.width,
    ogImageHeight: () => size.value?.height,
    ogImageAlt: () =>
      isDefault.value ? t('common.ogImageAlt', { siteName }) : undefined,
    twitterCard: 'summary_large_image',
  })
  useHead({ link: [{ rel: 'canonical', href: url }] })
}
