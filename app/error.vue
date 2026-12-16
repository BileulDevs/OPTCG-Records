<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const { t } = useI18n()

const notFound = computed(() => props.error.statusCode === 404)
// A page's own 404 message (e.g. "Card not found"), else a generic one: Nuxt's own
// "Page not found: /path" is not meant for visitors.
const title = computed(() =>
  notFound.value
    ? props.error.statusMessage?.startsWith('Page not found')
      ? t('error.notFound')
      : props.error.statusMessage || t('error.notFound')
    : t('error.generic'),
)
const message = computed(() =>
  notFound.value ? t('error.notFoundText') : t('common.retryLater'),
)

useSiteHead()
useHead({
  title,
  meta: [{ name: 'robots', content: 'noindex' }],
})
</script>

<template>
  <NuxtLayout>
    <div
      class="shell flex min-h-[70vh] flex-col items-start justify-center gap-6 py-20"
    >
      <p class="eyebrow flex items-center gap-3">
        <AppLogo class="h-5 w-auto" />
        {{ t('error.code', { code: error.statusCode }) }}
      </p>
      <p
        class="display text-[clamp(6rem,22vw,16rem)] leading-[0.8] text-transparent [-webkit-text-stroke:1.5px_var(--color-line-strong)]"
        aria-hidden="true"
      >
        {{ error.statusCode }}
      </p>
      <h1 class="display text-3xl sm:text-5xl">{{ title }}</h1>
      <p class="max-w-md text-muted">{{ message }}</p>
      <p class="flex flex-wrap gap-3 pt-2">
        <button
          type="button"
          class="btn btn-primary"
          @click="clearError({ redirect: '/cards' })"
        >
          {{ t('error.browseCards') }}
        </button>
        <button
          type="button"
          class="btn btn-ghost"
          @click="clearError({ redirect: '/' })"
        >
          {{ t('error.home') }}
        </button>
      </p>
    </div>
  </NuxtLayout>
</template>
