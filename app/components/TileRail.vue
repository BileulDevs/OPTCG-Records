<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/** The tiles are as wide as the --tile the parent sets. */
const props = defineProps<{
  id: string
  /** Names of the arrows. */
  previous: string
  next: string
  /** Last tile, to the whole list. */
  more?: { to: RouteLocationRaw; label: string; count: string } | null
}>()

const railElement = useTemplateRef<HTMLElement>('track')
const rail = useDragScroll(railElement)
const { grabbing, free, canPrev, canNext } = rail
const scrolls = computed(() => canPrev.value || canNext.value)

const arrows = computed(() => [
  {
    direction: -1 as const,
    icon: '←',
    label: props.previous,
    enabled: canPrev.value,
  },
  {
    direction: 1 as const,
    icon: '→',
    label: props.next,
    enabled: canNext.value,
  },
])
</script>

<template>
  <section :id="id" :aria-labelledby="`${id}-title`">
    <div class="shell flex flex-wrap items-end justify-between gap-6">
      <slot name="title" />
      <div class="flex items-center gap-3">
        <slot name="action" />
        <button
          v-for="arrow in arrows"
          :key="arrow.direction"
          type="button"
          class="hidden size-11 items-center justify-center rounded-full border border-line-strong transition-[border-color,background-color,color,opacity] hover:border-yolk hover:bg-yolk hover:text-on-yolk disabled:pointer-events-none sm:flex"
          :class="scrolls ? 'disabled:opacity-30' : 'disabled:opacity-0'"
          :disabled="!arrow.enabled"
          :aria-label="arrow.label"
          :aria-controls="`${id}-rail`"
          @click="rail.step(arrow.direction)"
        >
          <span aria-hidden="true">{{ arrow.icon }}</span>
        </button>
      </div>
    </div>

    <ul
      :id="`${id}-rail`"
      ref="track"
      class="shell flex scroll-px-5 gap-5 overflow-x-auto pt-2 pb-6 [contain:paint] [scrollbar-width:none] sm:scroll-px-8 sm:gap-7 lg:scroll-px-12 [&::-webkit-scrollbar]:hidden *:w-(--tile) *:shrink-0 *:snap-start"
      :class="[
        scrolls && (grabbing ? 'cursor-grabbing select-none' : 'cursor-grab'),
        { 'snap-x snap-mandatory': !free },
      ]"
      v-on="rail.listeners"
      @click.capture="rail.onClickCapture"
    >
      <slot />
      <li v-if="more">
        <NuxtLink
          :to="more.to"
          class="card-corners group flex aspect-[600/838] flex-col items-center justify-center gap-4 border border-dashed border-line-strong p-4 text-center transition-colors hover:border-yolk"
        >
          <span
            class="flex size-12 items-center justify-center rounded-full border border-line-strong transition-[background-color,border-color,color] group-hover:border-yolk group-hover:bg-yolk group-hover:text-on-yolk"
            aria-hidden="true"
            >→</span
          >
          <span class="display text-lg">{{ more.label }}</span>
          <span class="font-mono text-xs text-muted">{{ more.count }}</span>
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>
