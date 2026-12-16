/**
 * Site name and language of every page. Called by app.vue and error.vue: the error page is
 * rendered instead of app.vue.
 */
export function useSiteHead(): void {
  const { siteName } = useRuntimeConfig().public
  const { locale, locales } = useI18n()
  const language = computed(
    () =>
      locales.value.find((l) => l.code === locale.value)?.language ?? 'en-US',
  )
  useHead({
    titleTemplate: (title) => (title ? `${title} · ${siteName}` : siteName),
    htmlAttrs: { lang: language },
    meta: [
      { property: 'og:site_name', content: siteName },
      {
        property: 'og:locale',
        content: computed(() => language.value.replace('-', '_')),
      },
    ],
  })
}
