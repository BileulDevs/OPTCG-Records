<script setup lang="ts">
// The template keeps a root <div> even without a character: the page transition needs an
// element, not the comment a lone v-if leaves.
import { CARD_TYPES } from '#shared/card-values'
import { isIndexed } from '#shared/character'
import type { CardListResponse } from '#shared/schemas/card-list'
import type { CharacterResponse } from '#shared/schemas/character'
import type { ApiErrorBody } from '#shared/schemas/error'
import type { SleeveResponse } from '#shared/schemas/sleeve'
import type { FetchError } from 'ofetch'

/** Cards of a row before the tile that leads to the whole list. */
const ROW_SIZE = 12
const PLAYED_TYPES = CARD_TYPES.filter((type) => type !== 'DON')

const route = useRoute()
const slug = computed(() => String(route.params.name))
const page = computed(() => queryValue(route.query, 'page') || '1')

const newestFirst = computed(() => ({
  character: slug.value,
  sort: 'release',
  order: 'desc',
}))
const useRow = (query: { type: string; variant?: string }) =>
  useFetch<CardListResponse>('/api/cards', {
    query: computed(() => ({
      ...newestFirst.value,
      ...query,
      limit: ROW_SIZE,
    })),
  })

const [
  { data: character, error },
  { data: cards, error: cardsError, status },
  { data: leaders },
  { data: dons },
  { data: sleeves },
] = await Promise.all([
  useFetch<CharacterResponse>(
    () => `/api/characters/${encodeURIComponent(slug.value)}`,
  ),
  useFetch<CardListResponse, FetchError<ApiErrorBody>>('/api/cards', {
    query: computed(() => ({
      ...newestFirst.value,
      type: PLAYED_TYPES,
      page: page.value,
    })),
  }),
  useRow({ type: 'Leader', variant: 'none' }),
  useRow({ type: 'DON' }),
  useFetch<SleeveResponse[]>('/api/sleeves', {
    query: computed(() => ({ character: slug.value })),
  }),
])

const { t } = useI18n()
const { number } = useFormat()
useNotFoundError(error, t('error.characterNotFound'))

// Every known name leads here: "/characters/zoro" goes to "/characters/roronoa-zoro".
if (character.value && character.value.slug !== slug.value)
  await navigateTo(
    { params: { name: character.value.slug }, query: route.query },
    { redirectCode: 301, replace: true },
  )

usePageSeo(() => {
  const found = character.value
  if (!found) return { title: t('characters.title'), description: '' }
  const { name, otherNames, image } = found
  return {
    title: t('character.seo.title', { name }),
    description: [
      t('character.seo.description', {
        name,
        stats: characterStats(found)
          .map(([key, count]) =>
            t('character.seo.stat', {
              count: number(count),
              label: t(`character.stats.${key}`, count),
            }),
          )
          .join(' · '),
      }),
      ...(otherNames.length
        ? [t('character.otherNames', { names: otherNames.join(', ') })]
        : []),
    ].join(' '),
    image,
  }
})
useSeoMeta({
  robots: () =>
    Number(page.value) > 1 || (character.value && !isIndexed(character.value))
      ? 'noindex, follow'
      : undefined,
})

interface Section {
  id: string
  count: number
  cards?: CardListResponse | null
  query?: { type: string; variant?: string }
}

const sections = computed(() => {
  const { total = 0, limit = 0 } = cards.value?.meta ?? {}
  const all: Section[] = [
    {
      id: 'leaders',
      // On a single page of cards, they are easy to find without a row of their own.
      count: total > limit ? (leaders.value?.meta.total ?? 0) : 0,
      cards: leaders.value,
      query: { type: 'Leader', variant: 'none' },
    },
    { id: 'versions', count: character.value?.cardCount ?? 0 },
    {
      id: 'don',
      count: character.value?.donCount ?? 0,
      cards: dons.value,
      query: { type: 'DON' },
    },
    { id: 'sleeves', count: sleeves.value?.length ?? 0 },
  ]
  return all
    .filter(({ count }) => count)
    .map((section) => ({
      ...section,
      label: t(`character.sections.${section.id}`),
      more:
        section.query && section.count > ROW_SIZE
          ? {
              to: {
                path: '/cards',
                query: { character: character.value?.name, ...section.query },
              },
              label: t('character.seeAll'),
              count: t(
                'common.cardCount',
                { count: number(section.count) },
                section.count,
              ),
            }
          : null,
    }))
})
</script>

<template>
  <div>
    <template v-if="character">
      <div class="relative isolate overflow-x-clip pt-8 sm:pt-12">
        <div class="shell">
          <div class="flex items-center gap-4">
            <BackLink />
            <BreadcrumbTrail
              :items="[
                { label: $t('nav.characters'), to: '/characters' },
                { label: character.name },
              ]"
            />
          </div>
          <CharacterHero :character="character" class="mt-10" />
        </div>
      </div>

      <div
        v-if="sections.length > 1"
        class="sticky top-16 z-10 mt-14 border-b border-line bg-page/95"
      >
        <SectionNav
          :label="$t('character.sectionsLabel')"
          :sections="sections"
          class="shell"
        />
      </div>

      <template v-for="section in sections" :key="section.id">
        <div
          v-if="section.id === 'versions'"
          id="versions"
          class="shell scroll-mt-28 pt-14"
        >
          <SectionTitle :title="section.label" :count="number(section.count)" />
          <CardResults
            :list="cards"
            :pending="status === 'pending'"
            :error="cardsError"
            lazy
            class="mt-8"
          />
        </div>

        <TileRail
          v-else
          :id="section.id"
          :previous="$t('character.previous')"
          :next="$t('character.next')"
          :more="section.more"
          class="scroll-mt-28 space-y-4 pt-14 [--tile:min(40vw,13rem)]"
        >
          <template #title>
            <SectionTitle
              :id="`${section.id}-title`"
              :title="section.label"
              :count="number(section.count)"
            />
          </template>
          <template v-if="section.id === 'sleeves'">
            <li v-for="sleeve in sleeves" :key="sleeve.slug">
              <NuxtLink
                :to="{ path: '/sleeves', query: { sleeve: sleeve.slug } }"
                class="group block focus-visible:outline-offset-4"
              >
                <TiltCard :max="7">
                  <CardImage
                    :src="sleeve.image ?? ''"
                    alt=""
                    class="rounded-none"
                  />
                </TiltCard>
                <span
                  lang="en"
                  class="mt-3 line-clamp-2 block text-sm leading-snug transition-colors group-hover:text-yolk"
                  >{{ sleeve.name }}</span
                >
              </NuxtLink>
            </li>
          </template>
          <template v-else>
            <li v-for="card in section.cards?.data" :key="card.id">
              <CardTile :card="card" />
            </li>
          </template>
        </TileRail>
      </template>
    </template>
  </div>
</template>
