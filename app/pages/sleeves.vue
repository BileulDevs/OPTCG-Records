<script setup lang="ts">
import type { CardResponse } from '#shared/schemas/card'
import type { SleeveResponse } from '#shared/schemas/sleeve'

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

// With no card in the URL, the one picked for the sleeve. Fruits and patterns have none: the
// card shown before stays.
const cardId = computed<string>(
  (previous) =>
    queryValue(route.query, 'card') ||
    sleeve.value?.card ||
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

const showBack = ref(true)

// A new key plays the opening turn again: for a card picked by hand, not for one a sleeve brings.
const turns = ref(0)
watch(
  () => card.value?.id,
  (id) => {
    if (id === queryValue(route.query, 'card')) turns.value++
  },
)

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
      <div>
        <div class="mx-auto max-w-sm lg:sticky lg:top-24">
          <CardViewer3D
            v-if="card"
            :key="turns"
            :src="card.image"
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
            <dd class="text-shell">
              <template
                v-for="(character, index) in sleeve.characters"
                :key="character.slug"
              >
                <template v-if="index"> · </template>
                <NuxtLink :to="`/characters/${character.slug}`" class="link">{{
                  character.name
                }}</NuxtLink>
              </template>
              <template v-if="!sleeve.characters.length">{{
                sleeve.character ?? sleeve.name
              }}</template>
            </dd>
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

      <div class="min-w-0 space-y-12">
        <SleevePicker :sleeves="dressable" :selected="sleeve?.slug" />
        <SleeveCardPicker
          :selected="card?.id"
          :character="sleeve?.characters[0]?.name"
        />
      </div>
    </div>
  </div>
</template>
