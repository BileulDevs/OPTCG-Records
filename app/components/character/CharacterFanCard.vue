<script setup lang="ts">
import type { CharacterResponse } from '#shared/schemas/character'

const props = defineProps<{
  card: CharacterResponse['highlights'][number] & {
    rank: number
    offset: number
  }
}>()
const taken = defineModel<string>('taken')

/** The back and the edge are only there while they can be seen. */
const isTurning = ref(false)
const halfThickness = `${CARD_THICKNESS / 2}px`

const {
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerLeave,
  onTouchMove,
  onContextMenu,
  onClick,
} = useCardSpin(
  {
    stage: useTemplateRef('stage'),
    card: useTemplateRef('turning'),
    glare: useTemplateRef('glare'),
    glareBack: useTemplateRef('glareBack'),
  },
  () => false,
  {
    opening: false,
    onTake: () => {
      isTurning.value = true
      taken.value = props.card.id
    },
    onFaceUp: () => {
      isTurning.value = false
      if (taken.value === props.card.id) taken.value = undefined
    },
  },
)
</script>

<template>
  <li
    :class="{ best: card.rank === 0, taken: taken === card.id }"
    :style="{ '--offset': card.offset, '--rank': card.rank }"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="onPointerUp"
    @pointerleave="onPointerLeave"
    @touchmove="onTouchMove"
    @contextmenu="onContextMenu"
    @click.capture="onClick"
    @dragstart.prevent
  >
    <NuxtLink
      :to="{
        path: `/cards/${card.code}`,
        query: card.artVariant ? { variant: card.artVariant } : {},
      }"
      class="block active:cursor-grabbing"
    >
      <div class="card card-corners">
        <div ref="stage" class="relative [perspective:1000px]">
          <div ref="turning" class="relative [transform-style:preserve-3d]">
            <div class="front relative [backface-visibility:hidden]">
              <CardImage
                :src="cardImageUrl(card)"
                alt=""
                :eager="card.rank === 0"
                class="shadow-[0_18px_50px_-14px_rgb(0_0_0/0.9)]"
              />
              <div ref="glare" class="glare card-corners" />
            </div>
            <template v-if="isTurning">
              <div
                v-for="slice in cardEdgeSlices(false)"
                :key="slice.key"
                class="absolute inset-0"
                :class="slice.class"
                :style="slice.style"
              />
              <div
                class="back card-corners absolute inset-0 bg-raised-2 shadow-[0_18px_50px_-14px_rgb(0_0_0/0.9)] [backface-visibility:hidden]"
              >
                <img
                  :src="cardBackUrl(card.type)"
                  alt=""
                  width="600"
                  height="838"
                  decoding="async"
                  class="card-corners h-full w-full object-cover"
                />
                <div ref="glareBack" class="glare card-corners" />
              </div>
            </template>
          </div>
        </div>
      </div>
      <span class="sr-only">{{ card.name }} ({{ card.id }})</span>
    </NuxtLink>
  </li>
</template>

<style scoped>
/* Smaller towards the edges: a leaning card takes more room, and the one in front, loaded first,
   must stay the largest picture of the page (LCP). */
li {
  --zoom: calc(1 - max(var(--offset), var(--offset) * -1) * 0.06);
  --hand: rotate(calc(var(--offset) * 7deg)) scale(var(--zoom));
  --given: 15%;
  position: absolute;
  top: calc(9% + var(--offset) * var(--offset) * 1.98%);
  left: calc(32% + var(--offset) * 14.22%);
  width: 36%;
  pointer-events: none;
}

.best {
  --zoom: 1.14;
  --given: 48%;
}

/* What the pointer meets is the card at its place in the hand, which never moves: the picture
   that comes in front would keep it from the card that it covers. */
a::after {
  position: absolute;
  inset: 0;
  z-index: calc(12 - var(--rank));
  border-radius: 4.8% / 3.4%;
  pointer-events: auto;
  content: '';
  transform: var(--hand);
}

.card {
  position: relative;
  z-index: calc(5 - var(--rank));
  transform: var(--hand);
  transition: transform 0.5s var(--ease-out-expo);
  animation: deal 0.9s var(--ease-out-expo) calc(var(--rank) * 90ms + 120ms)
    backwards;
}

.taken .card,
a:focus-visible .card {
  z-index: 7;
  transform: var(--hand) translateY(-6%) scale(1.05);
}

@media (hover: hover) {
  li:hover .card {
    z-index: 6;
    transform: var(--hand) translateY(-6%) scale(1.05);
  }

  li:hover .glare {
    opacity: 1;
  }

  /* The next card covers the one under the mouse, but for a strip: it gives it part of its place, or
     a small move would change card. It keeps enough to be reached from there, and the card on its
     other side must not show through (z-index). */
  li:hover a::after {
    z-index: calc(13 - var(--rank));
  }

  li:hover + li a::after {
    clip-path: inset(0 0 0 var(--given));
  }

  li:has(+ li:hover) a::after {
    clip-path: inset(0 var(--given) 0 0);
  }
}

a:focus-visible {
  outline: none;
}

a:focus-visible .card {
  outline: 2px solid var(--color-yolk);
  outline-offset: 4px;
}

.front {
  transform: translateZ(v-bind(halfThickness));
}

.back {
  transform: rotateY(180deg) translateZ(v-bind(halfThickness));
}

.glare {
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity 0.3s;
}

.taken .glare {
  opacity: 1;
}

/* Dealt from under the hand, one after the other. */
@keyframes deal {
  from {
    opacity: 0;
    transform: translateY(24%);
  }
}
</style>
