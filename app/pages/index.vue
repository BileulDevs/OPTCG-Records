<script setup lang="ts">
import type { SetResponse } from '#shared/schemas/card'
import type { CardListResponse } from '#shared/schemas/card-list'

const { data: sets } = await useFetch<SetResponse[]>('/api/sets')

const latest = computed(() => latestBooster(sets.value ?? []))
const cardCount = computed(() =>
  sets.value ? sets.value.reduce((n, s) => n + s.cardCount, 0) : null,
)

// A premium booster reprints cards of other sets: what came out in it, not its own base prints.
const printsOf = (code = '') =>
  /^(PRB|PEB)-/.test(code) ? { includeReleased: 'true' } : { variant: 'none' }

// Skipped when the sets could not be read: there is no booster to show.
const { data: showcase } = await useFetch<CardListResponse>('/api/cards', {
  query: computed(() => ({
    set: latest.value?.code,
    rarity: ['L', 'SR', 'SEC'],
    ...printsOf(latest.value?.code),
    limit: 12,
  })),
  immediate: !!latest.value,
})

const { data: added } = await useFetch<CardListResponse>('/api/cards', {
  query: { sort: 'added', order: 'desc', limit: 9 },
})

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
      <HomeNewCards v-if="added?.data.length" :cards="added.data" />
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
