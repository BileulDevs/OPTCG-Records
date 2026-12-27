<script setup lang="ts">
// The views of a deck, the deck going from one to the other in the address. The slot holds what
// can be done with it.
export type DeckView = 'preview' | 'edit'

const props = defineProps<{
  current: DeckView
  query: { deck?: string; name?: string }
}>()
defineEmits<{ show: [view: DeckView] }>()

const tabs = computed<DeckView[]>(() =>
  props.query.deck ? ['preview', 'edit'] : ['edit'],
)
</script>

<template>
  <div
    class="flex flex-wrap-reverse items-center justify-between gap-x-8 border-b border-line"
  >
    <nav :aria-label="$t('deck.tabs.label')" class="-mb-px">
      <ul class="flex gap-6 font-mono text-xs sm:gap-8">
        <li v-for="view in tabs" :key="view">
          <NuxtLink
            :to="{ path: '/decklist', query }"
            class="flex border-b-2 py-4 transition-colors hover:text-shell"
            :class="
              view === current
                ? 'border-yolk text-shell'
                : 'border-transparent text-muted'
            "
            :aria-current="view === current ? 'page' : undefined"
            @click="$emit('show', view)"
          >
            {{ $t(`deck.tabs.${view}`) }}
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
