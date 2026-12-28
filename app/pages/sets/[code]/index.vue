<script setup lang="ts">
import type { SetResponse } from '#shared/schemas/card'
import type { CardListResponse } from '#shared/schemas/card-list'
import type { ApiErrorBody } from '#shared/schemas/error'
import type { FetchError } from 'ofetch'

const props = defineProps<{ set: SetResponse }>()

const route = useRoute()
const page = computed(() => queryValue(route.query, 'page') || '1')
const all = computed(() => queryValue(route.query, 'all') === 'true')

const {
  data: cards,
  error,
  status,
} = await useFetch<CardListResponse, FetchError<ApiErrorBody>>(
  () => `/api/sets/${encodeURIComponent(props.set.code)}/cards`,
  {
    query: computed(() => ({
      page: page.value,
      [all.value ? 'all' : 'includeReleased']: 'true',
    })),
  },
)

const setName = useSetName()
const name = computed(() => setName(props.set))

const { t } = useI18n()
const { date } = useFormat()
usePageSeo(() => ({
  title: `${props.set.code} · ${name.value.title ?? t('set.fallbackTitle')}`,
  description:
    props.set.releasedAt && isUpcoming(props.set.releasedAt)
      ? t('set.seo.upcoming', {
          date: date(props.set.releasedAt),
          name: props.set.name ?? props.set.code,
        })
      : t('set.seo.description', {
          count: props.set.releasedCount,
          name: props.set.name ?? props.set.code,
        }),
}))
</script>

<template>
  <StatePanel
    v-if="cards?.meta.total === 0"
    :title="$t('set.empty')"
    class="mt-10"
  >
    <p>{{ $t('set.emptyHint') }}</p>
  </StatePanel>
  <CardResults
    v-else
    :list="cards"
    :pending="status === 'pending'"
    :error="error"
    class="pt-10"
  />
</template>
