<script setup lang="ts">
// The sleeve on show and the card in it, chosen in the two pickers. The URL holds the
// choice (?sleeve=…&card=OP01-001_p1), so a sleeved card can be shared.
import type { CardItem, CardResponse } from '#shared/schemas/card'
import type { CardListResponse } from '#shared/schemas/card-list'
import type { SleeveResponse } from '#shared/schemas/sleeve'

/** Card shown first when the URL names none and the sleeve has no character card: the silver Luffy. */
const DEFAULT_CARD = 'OP05-119_p5'

const route = useRoute()

const { data: sleeves, error: sleevesError } =
  await useFetch<SleeveResponse[]>('/api/sleeves')
// Only the sleeves with art can dress a card: the oldest have none on the official site.
const dressable = computed(() => (sleeves.value ?? []).filter((s) => s.image))
const sleeve = computed(
  () =>
    dressable.value.find((s) => s.slug === queryValue(route.query, 'sleeve')) ??
    dressable.value[0] ??
    null,
)

/** Rarity filters from the highest print to the lowest (special rarities first). */
const PRINT_TIERS = ['MANGA', 'TR', 'SP', 'SEC', 'SR', 'L', 'R', 'UC', 'C', 'P']
/** Base rarities, lowest first: the rank of a print within its tier. */
const RARITY_RANK = ['P', 'C', 'UC', 'R', 'L', 'SR', 'SEC']
const variantNumber = (c: CardItem) => Number(c.artVariant?.slice(1) ?? 0)
function higherPrint(a: CardItem, b: CardItem): CardItem {
  const rank = (c: CardItem) => [
    RARITY_RANK.indexOf(c.rarity),
    c.language === 'EN' ? 1 : 0,
    variantNumber(c),
  ]
  const [ra, rb] = [rank(a), rank(b)]
  const i = ra.findIndex((v, k) => v !== rb[k])
  return i >= 0 && rb[i]! > ra[i]! ? b : a
}

// With no card in the URL, the sleeve's character ("Red ver. Monkey.D.Luffy ②"
// → Monkey.D.Luffy, "Luffy & Ace" → Luffy). Fruits and patterns find none: the card shown before stays.
const character = computed(() =>
  queryValue(route.query, 'card')
    ? ''
    : (sleeve.value?.character ?? '')
        .replace(/^.*\bver\.\s*/i, '')
        .split('&')[0]!
        .replace(/[②-⑳]/g, '')
        .trim(),
)
// Its highest print: the first tier that has one, from Manga down to common; within a tier
// the highest rarity, then English, then the latest variant. One request per tier tried.
const { data: characterCard } = await useAsyncData(
  'sleeve-character-card',
  async () => {
    if (!character.value) return null
    for (const rarity of PRINT_TIERS) {
      const { data } = await $fetch<CardListResponse>('/api/cards', {
        query: { q: character.value, rarity, limit: 100 },
      })
      const prints = data.filter(
        (c) => c.type !== 'Trophy' && c.name.startsWith(character.value),
      )
      if (prints.length) return prints.reduce(higherPrint).id
    }
    return null
  },
  { watch: [character] },
)

// A print id is "<code>" or "<code>_<variant>".
const cardId = computed<string>(
  (previous) =>
    queryValue(route.query, 'card') ||
    characterCard.value ||
    previous ||
    DEFAULT_CARD,
)
const { data: card } = await useFetch<CardResponse>(
  () => `/api/cards/${encodeURIComponent(cardId.value.split('_')[0]!)}`,
  {
    query: computed(() => {
      const variant = cardId.value.split('_')[1]
      return variant ? { variant } : {}
    }),
  },
)

// The sleeve is what the page is about: show its art first, the card a click away.
const showBack = ref(true)

const { t } = useI18n()
const { date } = useFormat()

const viewerAlt = computed(() => {
  if (!card.value) return ''
  const name = `${card.value.name} (${card.value.id})`
  return sleeve.value
    ? t('sleeves.inSleeve', { card: name, sleeve: sleeve.value.name })
    : name
})

usePageSeo(() => ({
  title: t('sleeves.title'),
  description: t('sleeves.seo.description'),
}))
</script>

<template>
  <div class="shell pt-12 sm:pt-16">
    <PageHeader :eyebrow="$t('sleeves.eyebrow')" :title="$t('sleeves.title')">
      <template #lead>
        <p>{{ $t('sleeves.lead') }}</p>
      </template>
    </PageHeader>

    <StatePanel
      v-if="sleevesError"
      tone="error"
      :title="$t('sleeves.loadError')"
      class="mt-10"
    >
      <p>{{ $t('common.retryLater') }}</p>
    </StatePanel>

    <div v-else class="grid gap-12 pt-10 lg:grid-cols-2 lg:gap-16">
      <!-- Viewer -->
      <div>
        <div class="mx-auto max-w-sm lg:sticky lg:top-24">
          <CardViewer3D
            v-if="card"
            :key="card.id"
            :src="cardImageUrl(card)"
            :back="cardBackUrl(card.type)"
            :sleeve="sleeve?.image ?? undefined"
            :show-back="showBack"
            :alt="viewerAlt"
          />
          <div class="mt-2 flex justify-center gap-2">
            <button
              type="button"
              class="chip"
              :aria-pressed="!showBack"
              :class="!showBack && 'border-yolk text-yolk'"
              @click="showBack = false"
            >
              {{ $t('sleeves.front') }}
            </button>
            <button
              type="button"
              class="chip"
              :aria-pressed="showBack"
              :class="showBack && 'border-yolk text-yolk'"
              @click="showBack = true"
            >
              {{ $t('sleeves.back') }}
            </button>
          </div>
          <dl v-if="sleeve" class="mt-6 space-y-1 text-center text-sm">
            <dt class="sr-only">{{ $t('sleeves.character') }}</dt>
            <!-- A plain sleeve has no character: its name stands in. -->
            <dd class="text-shell">{{ sleeve.character ?? sleeve.name }}</dd>
            <dt class="sr-only">{{ $t('sleeves.obtainedFrom') }}</dt>
            <dd v-if="sleeve.obtainedFrom.length" class="text-muted">
              {{ sleeve.obtainedFrom.join(' · ') }}
            </dd>
            <dt class="sr-only">{{ $t('sleeves.release') }}</dt>
            <dd v-if="sleeve.releasedAt" class="font-mono text-xs text-faint">
              {{ date(sleeve.releasedAt) }}
            </dd>
          </dl>
        </div>
      </div>

      <!-- Choices -->
      <div class="min-w-0 space-y-12">
        <SleevePicker :sleeves="dressable" :selected="sleeve?.slug" />
        <SleeveCardPicker :selected="card?.id" />
      </div>
    </div>
  </div>
</template>
