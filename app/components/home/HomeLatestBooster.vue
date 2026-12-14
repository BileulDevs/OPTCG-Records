<script setup lang="ts">
import type { CardItem, SetResponse } from '#shared/schemas/card'

/**
 * The headline cards of the newest booster in a rail: grabbed and flung with the mouse,
 * swiped on touch, stepped with the arrows. It ends on a "whole set" card instead of
 * scrolling through the set.
 */
const props = defineProps<{ set: SetResponse; cards: CardItem[] }>()
const { t } = useI18n()

const setName = useSetName()
const title = computed(() => setName(props.set).title ?? props.set.code)

const railElement = useTemplateRef<HTMLElement>('track')
const rail = useDragScroll(railElement)
const { grabbing, free, canPrev, canNext } = rail

const arrows = computed(() => [
  {
    direction: -1 as const,
    icon: '←',
    label: t('home.latest.previous'),
    enabled: canPrev.value,
  },
  {
    direction: 1 as const,
    icon: '→',
    label: t('home.latest.next'),
    enabled: canNext.value,
  },
])
</script>

<template>
  <section aria-labelledby="latest-title">
    <div class="shell flex flex-wrap items-end justify-between gap-6">
      <div>
        <p class="eyebrow">
          {{ $t('home.latest.eyebrow')
          }}<span class="text-yolk">{{ set.code }}</span>
        </p>
        <h2 id="latest-title" class="display mt-4 text-3xl sm:text-5xl">
          {{ title }}
        </h2>
      </div>
      <div class="flex items-center gap-3">
        <NuxtLink :to="`/sets/${set.code}`" class="btn btn-ghost">
          {{ $t('home.latest.seeAll', { count: set.releasedCount }) }}
          <span aria-hidden="true">→</span>
        </NuxtLink>
        <button
          v-for="arrow in arrows"
          :key="arrow.direction"
          type="button"
          class="hidden size-11 items-center justify-center rounded-full border border-line-strong transition-[border-color,background-color,color,opacity] hover:border-yolk hover:bg-yolk hover:text-on-yolk disabled:pointer-events-none disabled:opacity-30 sm:flex"
          :disabled="!arrow.enabled"
          :aria-label="arrow.label"
          aria-controls="latest-rail"
          @click="rail.step(arrow.direction)"
        >
          <span aria-hidden="true">{{ arrow.icon }}</span>
        </button>
      </div>
    </div>

    <ul
      id="latest-rail"
      ref="track"
      class="shell mt-12 flex scroll-px-5 gap-5 overflow-x-auto pt-2 pb-6 [contain:paint] [scrollbar-width:none] sm:scroll-px-8 sm:gap-7 lg:scroll-px-12 [&::-webkit-scrollbar]:hidden"
      :class="[
        grabbing ? 'cursor-grabbing select-none' : 'cursor-grab',
        { 'snap-x snap-mandatory': !free },
      ]"
      v-on="rail.listeners"
      @click.capture="rail.onClickCapture"
    >
      <li
        v-for="card in cards"
        :key="card.id"
        class="w-[58vw] max-w-[15rem] shrink-0 snap-start sm:w-[15rem]"
      >
        <CardTile :card="card" />
      </li>
      <li class="w-[58vw] max-w-[15rem] shrink-0 snap-start sm:w-[15rem]">
        <NuxtLink
          :to="`/sets/${set.code}`"
          class="card-corners group flex aspect-[600/838] flex-col items-center justify-center gap-4 border border-dashed border-line-strong p-6 text-center transition-colors hover:border-yolk"
        >
          <span
            class="flex size-12 items-center justify-center rounded-full border border-line-strong transition-[background-color,border-color,color] group-hover:border-yolk group-hover:bg-yolk group-hover:text-on-yolk"
            aria-hidden="true"
            >→</span
          >
          <span class="display text-lg">{{ $t('home.latest.wholeSet') }}</span>
          <span class="font-mono text-xs text-muted">{{
            $t(
              'common.cardCount',
              { count: set.releasedCount },
              set.releasedCount,
            )
          }}</span>
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>
