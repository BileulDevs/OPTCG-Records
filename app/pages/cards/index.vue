<script setup lang="ts">
import type { SetResponse } from '#shared/schemas/card'
import type { CardListResponse } from '#shared/schemas/card-list'
import type { ApiErrorBody } from '#shared/schemas/error'
import type { FetchError } from 'ofetch'

const route = useRoute()
// The URL is the filter state: its query goes to the API, which validates it.
const { data, status, error } = await useFetch<
  CardListResponse,
  FetchError<ApiErrorBody>
>('/api/cards', {
  query: computed(() => catalogueQuery(route.query)),
})
const { data: sets } = await useFetch<SetResponse[]>('/api/sets')

const { t } = useI18n()
const { number } = useFormat()
const traitName = useTraitName()
const filters = computed(() => activeFilters(route.query, t, traitName))

const page = computed(() => data.value?.meta.page ?? 1)
usePageSeo(() => ({
  title:
    page.value > 1
      ? t('cards.seo.titlePage', { page: page.value })
      : t('cards.seo.title'),
  description: data.value
    ? t('cards.seo.description', { count: number(data.value.meta.total) })
    : t('cards.seo.descriptionAll'),
}))
// The cards are all in the sitemap: in search results, the other pages only repeat the first.
useSeoMeta({ robots: () => (page.value > 1 ? 'noindex, follow' : undefined) })
</script>

<template>
  <div class="shell pt-12 sm:pt-16">
    <PageHeader :eyebrow="$t('cards.eyebrow')" :title="$t('cards.title')">
      <template #aside>
        <p class="font-mono text-sm text-muted" aria-live="polite">
          <i18n-t
            v-if="data"
            keypath="common.cardCount"
            :plural="data.meta.total"
            scope="global"
          >
            <template #count>
              <span class="text-shell">{{ number(data.meta.total) }}</span>
            </template>
          </i18n-t>
        </p>
      </template>
    </PageHeader>

    <div class="grid gap-10 pt-8 lg:grid-cols-[17rem_1fr] xl:gap-14">
      <CardFilterPanel
        :query="route.query"
        :sets="sets"
        :active-count="filters.length"
      />
      <div class="min-w-0 space-y-8">
        <CardActiveFilters :filters="filters" />
        <CardResults
          :list="data"
          :pending="status === 'pending'"
          :error="error"
          reset-to="/cards"
        />
      </div>
    </div>
  </div>
</template>
