<script setup lang="ts">
import type { SetResponse } from '#shared/schemas/card'
import type { CardListResponse } from '#shared/schemas/card-list'

const { data: sets } = await useFetch<SetResponse[]>('/api/sets')

const latest = computed(() => latestBooster(sets.value ?? []))
const cardCount = computed(() =>
  sets.value ? sets.value.reduce((n, s) => n + s.cardCount, 0) : null,
)

// Leaders and top rarities of the newest booster, base prints only. Skipped when the sets
// could not be read: there is no booster to show.
const { data: showcase } = await useFetch<CardListResponse>('/api/cards', {
  query: computed(() => ({
    set: latest.value?.code,
    rarity: ['L', 'SR', 'SEC'],
    variant: 'none',
    limit: 12,
  })),
  immediate: !!latest.value,
})

const { t } = useI18n()
usePageSeo(() => ({
  title: t('home.seo.title'),
  description: t('home.seo.description'),
}))

// The site and its card search, for search engines (WebSite).
const site = useSiteUrl()
useJsonLd({
  '@type': 'WebSite',
  name: 'Punk-Records',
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
    <HomeEntries class="pt-24 sm:pt-32" />
    <HomeLatestBooster
      v-if="latest && showcase?.data.length"
      :set="latest"
      :cards="showcase.data"
      class="pt-24 sm:pt-32"
    />
    <HomeApiTeaser :card-count="cardCount" class="pt-24 sm:pt-32" />
  </div>
</template>
