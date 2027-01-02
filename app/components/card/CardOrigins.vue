<script setup lang="ts">
import type {
  CardResponse,
  EventResponse,
  SetResponse,
} from '#shared/schemas/card'

const props = defineProps<{ card: CardResponse }>()

// A product name can carry a code that is not a set ("GIFT COLLECTION 2023 [GC-01]",
// "Set Sail Deck Set [SD-01]"): only the codes of known sets become links, the others
// are shown the same way as plain text.
const { data: sets } = await useFetch<SetResponse[]>('/api/sets', {
  key: 'sets',
})
const setCodes = computed(() => new Set(sets.value?.map((s) => s.code)))
const { data: events } = await useFetch<EventResponse[]>('/api/events', {
  key: 'events',
})

const setName = useSetName()
const traitName = useTraitName()
const products = computed(() =>
  props.card.obtainedFrom.map((text) => {
    const { code, title: productTitle } = productSet(text)
    const event = eventLink(text, props.card.events, events.value ?? [])
    // "Double Pack Set Vol.13 [OP-18]" holds OP-18 boosters, but has its own tab.
    const isSet = code && setCodes.value.has(code) && !event?.query
    const title = (isSet && setName({ code, name: null }).title) || productTitle
    return {
      text,
      label: code ? `${title} (${code})` : text,
      code: isSet ? code : null,
      event,
    }
  }),
)
</script>

<template>
  <div class="grid gap-10 sm:grid-cols-2">
    <section v-if="card.characters.length" aria-labelledby="characters-title">
      <h2 id="characters-title" class="eyebrow">
        {{ $t('card.character', card.characters.length) }}
      </h2>
      <ul class="mt-4 flex flex-wrap gap-1.5">
        <li v-for="character in card.characters" :key="character.slug">
          <NuxtLink :to="`/characters/${character.slug}`" class="chip">
            {{ character.name }}
          </NuxtLink>
        </li>
      </ul>
    </section>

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
            >{{ product.label }}</NuxtLink
          >
          <NuxtLink
            v-else-if="product.event"
            :to="product.event"
            class="link"
            >{{ product.label }}</NuxtLink
          >
          <template v-else>{{ product.label }}</template>
        </li>
      </ul>
    </section>
  </div>
</template>
