<script setup lang="ts">
import type { SetResponse } from '#shared/schemas/card'
import type { CardListResponse } from '#shared/schemas/card-list'
import type { ApiErrorBody } from '#shared/schemas/error'
import type { FetchError } from 'ofetch'

// The cards of a set, under its header (pages/sets/[code].vue).
const props = defineProps<{ set: SetResponse }>()

const route = useRoute()
const page = computed(() => queryValue(route.query, 'page') || '1')

const {
  data: cards,
  error,
  status,
} = await useFetch<CardListResponse, FetchError<ApiErrorBody>>(
  () => `/api/sets/${encodeURIComponent(props.set.code)}/cards`,
  {
    // The set's own cards and those released in it, mixed in the usual order.
    query: computed(() => ({ page: page.value, includeReleased: 'true' })),
  },
)

const setName = useSetName()
const name = computed(() => setName(props.set))

const { t } = useI18n()
usePageSeo(() => ({
  title: `${props.set.code} · ${name.value.title ?? t('set.fallbackTitle')}`,
  description: t('set.seo.description', {
    count: props.set.releasedCount,
    name: props.set.name ?? props.set.code,
  }),
}))
</script>

<template>
  <CardResults
    :list="cards"
    :pending="status === 'pending'"
    :error="error"
    class="pt-10"
  />
</template>
