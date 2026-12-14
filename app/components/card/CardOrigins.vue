<script setup lang="ts">
import type { CardItem, SetResponse } from '#shared/schemas/card'

const props = defineProps<{ card: CardItem }>()

// A product name can carry a code that is not a set ("GIFT COLLECTION 2023 [GC-01]",
// "Set Sail Deck Set [SD-01]"): only the codes of known sets become links.
const { data: sets } = await useFetch<SetResponse[]>('/api/sets', {
  key: 'sets',
})
const setCodes = computed(() => new Set(sets.value?.map((s) => s.code)))

/**
 * Products the card comes from, linked to their set when the name carries its code, else to
 * the event the print belongs to ("Offline Regional 2023 – Winner" → CS-2023): a print is in
 * one event at most.
 */
const setName = useSetName()
const traitName = useTraitName()
const products = computed(() =>
  props.card.obtainedFrom.map((text) => {
    const { code, title: productTitle } = productSet(text)
    // The set's name in the visitor's language when it has one, else the card list's text.
    const title = setName({ code, name: null }).title ?? productTitle
    return code && setCodes.value.has(code)
      ? { text, code, title, event: null }
      : { text, code: null, title, event: props.card.events[0] ?? null }
  }),
)
</script>

<template>
  <div class="grid gap-10 sm:grid-cols-2">
    <section v-if="card.traits.length" aria-labelledby="traits-title">
      <h2 id="traits-title" class="eyebrow">{{ $t('card.traits') }}</h2>
      <ul class="mt-4 flex flex-wrap gap-1.5">
        <li v-for="trait in card.traits" :key="trait">
          <NuxtLink :to="{ path: '/cards', query: { trait } }" class="chip">
            {{ traitName(trait) }}
          </NuxtLink>
        </li>
      </ul>
    </section>

    <section v-if="card.artists.length" aria-labelledby="artist-title">
      <h2 id="artist-title" class="eyebrow">
        {{ $t('card.artist', card.artists.length) }}
      </h2>
      <ul class="mt-4 flex flex-wrap gap-1.5">
        <li v-for="artist in card.artists" :key="artist">
          <NuxtLink :to="{ path: '/cards', query: { artist } }" class="chip">
            {{ artist }}
          </NuxtLink>
        </li>
      </ul>
    </section>

    <section v-if="products.length" aria-labelledby="products-title">
      <h2 id="products-title" class="eyebrow">{{ $t('card.availableIn') }}</h2>
      <ul class="mt-4 space-y-2 text-sm text-muted">
        <li v-for="product in products" :key="product.text">
          <NuxtLink
            v-if="product.code"
            :to="`/sets/${product.code}`"
            class="link"
            >{{ product.title }} ({{ product.code }})</NuxtLink
          >
          <NuxtLink
            v-else-if="product.event"
            :to="`/events/${product.event}`"
            class="link"
            >{{ product.text }}</NuxtLink
          >
          <template v-else>{{ product.text }}</template>
        </li>
      </ul>
    </section>
  </div>
</template>
