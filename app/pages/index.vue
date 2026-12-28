<script setup lang="ts">
import type { SetResponse } from '#shared/schemas/card'
import type { CardListResponse } from '#shared/schemas/card-list'

const { data: sets } = await useFetch<SetResponse[]>('/api/sets')

const latest = computed(() => latestBooster(sets.value ?? []))
const cardCount = computed(() =>
  sets.value ? sets.value.reduce((n, s) => n + s.cardCount, 0) : null,
)

// Skipped when the sets could not be read: there is no booster to show.
const { data: showcase } = await useFetch<CardListResponse>('/api/cards', {
  query: computed(() => ({
    set: latest.value?.code,
    rarity: ['L', 'SR', 'SEC'],
    variant: 'none',
    limit: 12,
  })),
  immediate: !!latest.value,
})

const NEW_CARDS = 9
const lastAdded = { sort: 'added', order: 'desc', limit: NEW_CARDS }
const [{ data: prints }, { data: bases }] = await Promise.all([
  useFetch<CardListResponse>('/api/cards', { query: lastAdded }),
  useFetch<CardListResponse>('/api/cards', {
    query: { ...lastAdded, variant: 'none' },
  }),
])
const added = computed(() =>
  newCards(prints.value?.data ?? [], bases.value?.data ?? [], NEW_CARDS),
)

const { t } = useI18n()
usePageSeo(() => ({
  title: t('home.seo.title'),
  description: t('home.seo.description'),
}))

const { siteName } = useRuntimeConfig().public
const site = useSiteUrl()
useJsonLd({
  '@type': 'WebSite',
  name: siteName,
  url: `${site}/`,
  potentialAction: {
    '@type': 'SearchAction',
    target: {
      '@type': 'EntryPoint',
      urlTemplate: `${site}/cards?q={search_term_string}`,
    },
    'query-input': 'required name=search_term_string',
  },
})
</script>

<template>
  <div>
    <HomeHero :sets="sets" :latest="latest" :card-count="cardCount" />
    <HomeEntries class="pt-24 sm:pt-32">
      <HomeNewCards v-if="added.length" :cards="added" />
    </HomeEntries>
    <HomeLatestBooster
      v-if="latest && showcase?.data.length"
      :set="latest"
      :cards="showcase.data"
      class="pt-24 sm:pt-32"
    />
    <HomeApiTeaser :card-count="cardCount" class="pt-24 sm:pt-32" />
  </div>
</template>
