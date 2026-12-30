<script setup lang="ts">
import type { OpenApiDocument } from '~/utils/api-routes'

const { data: doc, error } =
  await useFetch<OpenApiDocument>('/api/openapi.json')

const { t } = useI18n()
const { siteName } = useRuntimeConfig().public
const origin = computed(() => doc.value?.servers[0]?.url ?? '')
const routes = computed(() => (doc.value ? apiRoutes(doc.value, t) : []))

// The route being read, highlighted in the list. The reading line is just under the fixed
// header, where a jump to an article puts its top (scroll-mt-24).
const { active: activeAnchor, select: selectRoute } = useScrollSpy(
  () => routes.value.map((r) => r.anchor),
  140,
)

const RULES = ['rateLimit', 'cache', 'errors', 'cors', 'data', 'readOnly']
// The error shape is code: kept out of the messages, where braces are placeholders.
const ERROR_SHAPE = '{ error: { code, message, details } }'

usePageSeo(() => ({
  title: t('api.seo.title'),
  description: t('api.seo.description'),
}))
</script>

<template>
  <div class="shell pt-12 sm:pt-16">
    <PageHeader :eyebrow="$t('api.eyebrow')" :title="$t('api.title')">
      <template #lead>
        <i18n-t keypath="api.lead" tag="p" scope="global">
          <template #link>
            <a href="/api/openapi.json" class="link text-shell">{{
              $t('api.leadLink')
            }}</a>
          </template>
        </i18n-t>
        <div class="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
          <NuxtLink to="/api-docs/swagger" class="btn btn-primary">
            {{ $t('api.trySwagger') }} <span aria-hidden="true">→</span>
          </NuxtLink>
          <NuxtLink to="/api-docs/changelog" class="link text-sm">{{
            $t('api.changes.link')
          }}</NuxtLink>
        </div>
      </template>
      <template #aside>
        <p class="eyebrow">{{ $t('api.baseUrl') }}</p>
        <p
          class="mt-2 rounded-lg border border-line bg-raised px-4 py-3 font-mono text-sm break-all text-shell"
        >
          {{ origin }}
        </p>
      </template>
    </PageHeader>

    <section aria-labelledby="rules-title" class="pt-16">
      <h2 id="rules-title" class="display text-2xl sm:text-3xl">
        {{ $t('api.rulesTitle') }}
      </h2>
      <p
        class="mt-6 max-w-3xl border-l-2 border-yolk pl-4 text-lg leading-relaxed text-shell"
      >
        {{ $t('about.terms.credit', { siteName }) }}
      </p>
      <ol
        class="mt-8 grid border-t border-l border-line sm:grid-cols-2 lg:grid-cols-3"
      >
        <li
          v-for="(rule, index) in RULES"
          :key="rule"
          class="border-r border-b border-line p-6"
        >
          <p class="font-mono text-xs text-yolk" aria-hidden="true">
            0{{ index + 1 }}
          </p>
          <h3 class="mt-4 font-medium">{{ $t(`api.rules.${rule}.title`) }}</h3>
          <p class="mt-2 text-sm leading-relaxed text-muted">
            {{ $t(`api.rules.${rule}.text`, { shape: ERROR_SHAPE }) }}
          </p>
        </li>
      </ol>
    </section>

    <section
      aria-labelledby="routes-title"
      class="grid gap-12 pt-20 lg:grid-cols-[14rem_1fr]"
    >
      <div>
        <h2 id="routes-title" class="display text-2xl sm:text-3xl">
          {{ $t('api.routesTitle') }}
        </h2>
        <nav
          v-if="routes.length"
          :aria-label="$t('api.routesLabel')"
          class="mt-6 hidden lg:sticky lg:top-24 lg:block"
        >
          <ul class="space-y-1 border-l border-line font-mono text-xs">
            <li v-for="route in routes" :key="route.anchor">
              <a
                :href="`#${route.anchor}`"
                class="-ml-px block border-l py-1.5 pl-4 break-all transition-colors hover:border-yolk hover:text-shell"
                :class="
                  route.anchor === activeAnchor
                    ? 'border-yolk text-shell'
                    : 'border-transparent text-muted'
                "
                :aria-current="
                  route.anchor === activeAnchor ? 'location' : undefined
                "
                @click="selectRoute(route.anchor)"
                >{{ route.path }}</a
              >
            </li>
          </ul>
        </nav>
      </div>

      <div class="min-w-0 space-y-6">
        <StatePanel v-if="error" tone="error" :title="$t('api.loadError')">
          <p>{{ $t('common.retryLater') }}</p>
        </StatePanel>
        <ApiRouteCard
          v-for="route in routes"
          :key="route.path"
          :route="route"
        />
      </div>
    </section>
  </div>
</template>
