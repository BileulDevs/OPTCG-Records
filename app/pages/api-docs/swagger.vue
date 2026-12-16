<script setup lang="ts">
import { withoutEmptyParams } from '~/utils/query'

// Swagger UI is browser-only and heavy (about 1 MB): its script and styles load on this
// page only, after mount. Self-hosted (swagger-ui-dist): no third-party request.
const container = useTemplateRef('container')
const status = ref<'loading' | 'ready' | 'error'>('loading')

onMounted(async () => {
  try {
    const [{ default: SwaggerUIBundle }] = await Promise.all([
      import('swagger-ui-dist/swagger-ui-es-bundle.js'),
      import('swagger-ui-dist/swagger-ui.css'),
    ])
    if (!container.value) return
    SwaggerUIBundle({
      domNode: container.value,
      url: '/api/openapi.json',
      deepLinking: true,
      docExpansion: 'list',
      defaultModelsExpandDepth: 0,
      tryItOutEnabled: true,
      displayRequestDuration: true,
      // A list cleared back to "--" is sent as "rarity=", which the API rejects (an empty
      // list is not a filter): send only the parameters that have a value.
      requestInterceptor: (request) => ({
        ...request,
        url: withoutEmptyParams(request.url),
      }),
    })
    status.value = 'ready'
  } catch (error) {
    console.error('Swagger UI could not load', error)
    status.value = 'error'
  }
})

// Swagger UI's own dark theme hangs on this class of <html>; set on this page only.
useHead({ htmlAttrs: { class: 'dark-mode' } })

const { siteName } = useRuntimeConfig().public
const { t } = useI18n()
usePageSeo(() => ({
  title: 'Swagger UI',
  description: t('api.swagger.seo.description', { siteName }),
}))
</script>

<template>
  <div class="shell pt-12 sm:pt-16">
    <PageHeader :eyebrow="$t('api.eyebrow')" title="Swagger UI">
      <template #lead>
        <p>{{ $t('api.swagger.lead') }}</p>
      </template>
      <template #aside>
        <div class="flex flex-wrap gap-3">
          <NuxtLink to="/api-docs" class="btn btn-ghost">
            <span aria-hidden="true">←</span> {{ $t('api.swagger.docs') }}
          </NuxtLink>
          <a href="/api/openapi.json" class="btn btn-ghost">openapi.json</a>
        </div>
      </template>
    </PageHeader>

    <div class="mt-10">
      <StatePanel
        v-if="status === 'error'"
        tone="error"
        :title="$t('api.swagger.loadError')"
      >
        <i18n-t keypath="api.swagger.fallback" tag="p" scope="global">
          <template #link>
            <NuxtLink to="/api-docs" class="link text-shell">{{
              $t('api.swagger.fallbackLink')
            }}</NuxtLink>
          </template>
        </i18n-t>
      </StatePanel>
      <div
        v-else
        class="swagger overflow-hidden rounded-xl border border-line bg-raised px-2 py-4 sm:px-6"
        :aria-busy="status === 'loading'"
      >
        <div v-if="status === 'loading'" class="space-y-3 p-4">
          <div class="skeleton h-6 w-1/3 rounded" />
          <div class="skeleton h-12 rounded" />
          <div class="skeleton h-12 rounded" />
          <div class="skeleton h-12 rounded" />
        </div>
        <div ref="container" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.swagger :deep(.swagger-ui),
.swagger :deep(.swagger-ui .scheme-container) {
  background: transparent;
  box-shadow: none;
}

.swagger :deep(.swagger-ui),
.swagger :deep(.swagger-ui .info .title) {
  font-family: var(--font-sans);
}

.swagger :deep(.swagger-ui code),
.swagger :deep(.swagger-ui pre) {
  font-family: var(--font-mono);
}

.swagger :deep(.swagger-ui .information-container) {
  display: none;
}
</style>

<style>
/* Swagger UI's dark theme also paints the whole page (html.dark-mode): keep the site's. */
:root.dark-mode {
  background: var(--color-page);
}
</style>
