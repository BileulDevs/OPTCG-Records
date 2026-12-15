<script setup lang="ts">
import type { SetResponse } from '#shared/schemas/card'
import type { LocationQuery } from 'vue-router'

/**
 * The catalogue filters: a sticky column from lg up, a full-screen sheet behind a button
 * below. While the sheet is open the page behind cannot scroll and focus starts on its
 * close button; Escape or "Appliquer" closes it.
 */
defineProps<{
  query: LocationQuery
  sets: SetResponse[] | null | undefined
  activeCount: number
}>()

const open = ref(false)
const closeButton = useTemplateRef('closeButton')

watch(open, async (isOpen) => {
  document.documentElement.style.overflow = isOpen ? 'hidden' : ''
  if (isOpen) {
    await nextTick()
    closeButton.value?.focus()
  }
})
onBeforeUnmount(() => (document.documentElement.style.overflow = ''))
</script>

<template>
  <aside>
    <button
      type="button"
      class="btn btn-ghost w-full justify-between lg:hidden"
      :aria-expanded="open"
      aria-controls="card-filters"
      @click="open = true"
    >
      {{ $t('filters.toggle') }}
      <span
        v-if="activeCount"
        class="rounded-full bg-yolk px-2 py-0.5 font-mono text-[0.6875rem] text-on-yolk"
        >{{ activeCount }}</span
      >
    </button>
    <div
      id="card-filters"
      :class="
        open
          ? 'fixed inset-0 z-[55] overflow-y-auto bg-page px-5 pb-10'
          : 'hidden'
      "
      class="lg:sticky lg:top-24 lg:block lg:max-h-[calc(100dvh-7rem)] lg:-ml-1 lg:overflow-y-auto lg:pr-3 lg:pb-1 lg:pl-1 lg:[scrollbar-width:thin]"
      @keydown.esc="open = false"
    >
      <div
        v-if="open"
        class="sticky top-0 z-10 -mx-5 mb-4 flex h-16 items-center justify-between border-b border-line bg-page px-5 lg:hidden"
      >
        <p class="display">{{ $t('filters.title') }}</p>
        <button
          ref="closeButton"
          type="button"
          class="btn btn-ghost px-4"
          @click="open = false"
        >
          {{ $t('filters.close') }}
        </button>
      </div>
      <CardFilters :query="query" :sets="sets" @applied="open = false" />
    </div>
  </aside>
</template>
