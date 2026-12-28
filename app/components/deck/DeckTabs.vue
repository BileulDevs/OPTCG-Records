<script setup lang="ts">
// The views of a deck, the deck going from one to the other in the address. The slot holds what
// can be done with it.
export type DeckView = 'preview' | 'edit' | 'check' | 'mine'

const props = defineProps<{
  current: DeckView
  query: { deck?: string; name?: string }
}>()
defineEmits<{ show: [view: DeckView] }>()

const route = useRoute()
const { decks } = useMyDecks()
const tabs = computed(() => {
  // The format is kept from one check to the next.
  const query = { ...props.query, format: route.query.format }
  return [
    ...(props.query.deck
      ? [{ view: 'preview' as const, to: { path: '/decklist', query } }]
      : []),
    {
      view: 'edit' as const,
      to: { path: '/decklist', query, state: { isEditing: true } },
    },
    { view: 'check' as const, to: { path: '/decklist/check', query } },
    { view: 'mine' as const, to: { path: '/decklist/mine', query } },
  ]
})
</script>

<template>
  <div
    class="flex flex-wrap-reverse items-center justify-between gap-x-8 border-b border-line"
  >
    <nav :aria-label="$t('deck.tabs.label')" class="-mb-px">
      <ul class="flex gap-4 font-mono text-xs sm:gap-8">
        <li v-for="{ view, to } in tabs" :key="view">
          <NuxtLink
            :to="to"
            class="flex border-b-2 py-4 transition-colors hover:text-shell"
            :class="
              view === current
                ? 'border-yolk text-shell'
                : 'border-transparent text-muted'
            "
            :aria-current="view === current ? 'page' : undefined"
            @click="$emit('show', view)"
          >
            {{ $t(`deck.tabs.${view}`)
            }}<span
              v-if="view === 'mine' && decks.length"
              class="ml-1.5 text-faint"
              >{{ decks.length }}</span
            >
          </NuxtLink>
        </li>
      </ul>
    </nav>
    <div
      v-if="$slots.default"
      class="flex flex-wrap gap-1 py-2 max-sm:w-full max-sm:*:grow sm:gap-2"
    >
      <slot />
    </div>
  </div>
</template>
