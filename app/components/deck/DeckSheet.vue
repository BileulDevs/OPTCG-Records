<script setup lang="ts">
// The deck as it is shared: every card in sight, with its number of copies.
import type { CardItem } from '#shared/schemas/card'

defineProps<{ leader: CardItem | null; lines: DeckLine[]; total: number }>()
const emit = defineEmits<{ open: [card: CardItem] }>()

/** How far (px) the pointer may move during a click: beyond, it was turning the card. */
const CLICK_SLOP = 6
let pressX = 0
let pressY = 0

function onPress(event: PointerEvent) {
  pressX = event.clientX
  pressY = event.clientY
}

function onClick(event: MouseEvent, card: CardItem) {
  const moved = Math.hypot(event.clientX - pressX, event.clientY - pressY)
  if (moved < CLICK_SLOP) emit('open', card)
}
</script>

<template>
  <div
    class="grid gap-10"
    :class="{ 'lg:grid-cols-[18rem_1fr] xl:gap-14': leader }"
  >
    <aside v-if="leader" class="min-w-0 lg:sticky lg:top-24 lg:self-start">
      <div
        class="grid grid-cols-[2fr_3fr] items-start gap-5 lg:grid-cols-1 lg:gap-6"
      >
        <CardViewer3D
          :key="leader.id"
          :src="cardImageUrl(leader)"
          :back="cardBackUrl(leader.type)"
          :alt="`${leader.name} (${leader.id})`"
          class="-mb-10"
          @pointerdown="onPress"
          @click="onClick($event, leader)"
        />
        <div class="min-w-0 space-y-5">
          <div>
            <p class="flex items-center gap-2 font-mono text-xs text-muted">
              <ColorDots :colors="leader.colors" />{{ leader.id }}
            </p>
            <h2 class="display mt-1 text-base break-words sm:text-xl">
              <button
                type="button"
                class="cursor-pointer text-left transition-colors hover:text-yolk"
                @click="emit('open', leader)"
              >
                {{ leader.name }}
              </button>
            </h2>
          </div>
          <DeckTotal :total="total" :colors="leader.colors" />
        </div>
      </div>
      <DeckStats v-if="lines.length" :lines="lines" class="mt-6" />
    </aside>

    <DeckTotal v-else :total="total" />

    <ul
      v-if="lines.length"
      class="grid grid-cols-3 content-start gap-x-4 gap-y-7 sm:grid-cols-4 sm:gap-x-5"
      :class="
        leader
          ? 'xl:grid-cols-5 2xl:grid-cols-6'
          : 'lg:grid-cols-6 xl:grid-cols-7'
      "
      :aria-label="$t('deck.cards')"
    >
      <li
        v-for="({ card, count }, index) in lines"
        :key="card.id"
        class="animate-rise"
        :style="{ animationDelay: `${Math.min(index, 12) * 35}ms` }"
      >
        <button
          type="button"
          class="group w-full cursor-pointer text-left"
          @click="emit('open', card)"
        >
          <span class="relative block">
            <TiltCard :max="7">
              <CardImage
                :src="cardImageUrl(card)"
                alt=""
                :eager="index < 6"
                class="shadow-[0_12px_30px_-12px_rgb(0_0_0/0.8)]"
              />
            </TiltCard>
            <span
              class="display absolute -right-1.5 -bottom-2 rounded-full bg-yolk px-2.5 py-1 text-sm text-on-yolk ring-4 ring-page"
              >×{{ count }}</span
            >
          </span>
          <span
            class="mt-3 block truncate text-sm font-medium transition-colors group-hover:text-yolk"
            >{{ card.name }}</span
          >
          <span class="block truncate font-mono text-[0.6875rem] text-muted">{{
            card.id
          }}</span>
        </button>
      </li>
    </ul>
    <p v-else class="text-muted">{{ $t('deck.empty') }}</p>
  </div>
</template>
