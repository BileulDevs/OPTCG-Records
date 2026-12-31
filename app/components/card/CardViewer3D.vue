<script setup lang="ts">
/** The physics lives in useCardSpin, the geometry in utils/card-viewer-geometry. */
const props = defineProps<{
  src: string
  back: string
  alt: string
  sleeve?: string
  showBack?: boolean
}>()

/** Depth of each face from the middle of the card, read by the scoped styles. */
const halfThickness = `${CARD_THICKNESS / 2}px`
const glareDepth = computed(() =>
  props.sleeve ? `${SLEEVE_Z.glare}px` : `${CARD_THICKNESS / 2 + 0.5}px`,
)
const glareBackDepth = computed(() =>
  props.sleeve ? `${-SLEEVE_Z.back + 0.5}px` : `${CARD_THICKNESS / 2 + 0.5}px`,
)
const slices = computed(() => cardEdgeSlices(Boolean(props.sleeve)))

const {
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerLeave,
  onTouchMove,
  onContextMenu,
  onKey,
} = useCardSpin(
  {
    stage: useTemplateRef('stage'),
    card: useTemplateRef('card'),
    glare: useTemplateRef('glare'),
    glareBack: useTemplateRef('glareBack'),
    shadow: useTemplateRef('shadow'),
  },
  () => props.showBack,
)
</script>

<template>
  <div class="relative select-none">
    <div
      ref="stage"
      class="relative cursor-grab touch-pan-y [-webkit-touch-callout:none] [perspective:1600px] focus-visible:outline-offset-8 active:cursor-grabbing"
      tabindex="0"
      role="img"
      :aria-label="$t('card.viewerLabel', { alt })"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @pointerleave="onPointerLeave"
      @touchmove="onTouchMove"
      @contextmenu="onContextMenu"
      @keydown="onKey"
      @dragstart.prevent
    >
      <div ref="card" class="relative [transform-style:preserve-3d]">
        <div
          v-for="slice in slices"
          :key="slice.key"
          class="absolute inset-0"
          :class="slice.class"
          :style="slice.style"
          aria-hidden="true"
        />
        <template v-if="sleeve">
          <div
            v-for="strip in SLEEVE_RIM"
            :key="strip.key"
            class="absolute"
            :style="strip.style"
            aria-hidden="true"
          />
          <div
            class="sleeve-lining absolute inset-0"
            :style="atDepth(SLEEVE_Z.lining)"
            aria-hidden="true"
          />
          <div
            class="absolute [backface-visibility:hidden]"
            :style="{ inset: CARD_INSET, ...atDepth(SLEEVE_Z.cardFront) }"
          >
            <CardImage :key="src" :src="src" alt="" eager />
          </div>
          <!-- Gives the stage its size: the parts of the sleeve are all positioned. -->
          <div class="aspect-[600/838]" aria-hidden="true" />
          <div
            class="sleeve-front absolute [backface-visibility:hidden]"
            :style="{ inset: RIM_INSET, ...atDepth(SLEEVE_Z.front) }"
            aria-hidden="true"
          />
          <div
            class="absolute inset-0 [backface-visibility:hidden]"
            :style="{
              transform: `rotateY(180deg) translateZ(${-SLEEVE_Z.back}px)`,
            }"
          >
            <img
              :src="sleeve"
              alt=""
              width="600"
              height="838"
              decoding="async"
              draggable="false"
              class="h-full w-full object-cover"
            />
          </div>
        </template>
        <template v-else>
          <div
            class="face-front [backface-visibility:hidden]"
            aria-hidden="true"
          >
            <CardImage :src="src" :alt="alt" eager />
          </div>
          <div class="face-back absolute inset-0 [backface-visibility:hidden]">
            <img
              :src="back"
              alt=""
              width="600"
              height="838"
              decoding="async"
              draggable="false"
              class="card-corners h-full w-full object-cover"
            />
          </div>
        </template>
        <div
          ref="glare"
          class="glare pointer-events-none absolute inset-0 [backface-visibility:hidden]"
          :class="!sleeve && 'card-corners'"
          :style="sleeve ? { inset: RIM_INSET } : undefined"
          aria-hidden="true"
        />
        <div
          ref="glareBack"
          class="glare-back pointer-events-none absolute inset-0 [backface-visibility:hidden]"
          :class="!sleeve && 'card-corners'"
          aria-hidden="true"
        />
      </div>
    </div>
    <div
      class="floor pointer-events-none relative mx-auto mt-3 flex h-16 w-full items-center justify-center"
      aria-hidden="true"
    >
      <div ref="shadow" class="floor-shadow h-5 w-2/3 rounded-[50%] blur-md" />
    </div>
  </div>
</template>

<style scoped>
.face-front {
  transform: translateZ(v-bind(halfThickness));
}

.face-back {
  transform: rotateY(180deg) translateZ(v-bind(halfThickness));
}

.sleeve-lining {
  background: linear-gradient(
    135deg,
    #b4bac3 0%,
    #6f7681 30%,
    #c9ced6 50%,
    #636a75 72%,
    #a3a9b3 100%
  );
}

.sleeve-front {
  background: linear-gradient(
    125deg,
    rgb(255 255 255 / 0.16) 0%,
    transparent 35%,
    transparent 65%,
    rgb(255 255 255 / 0.08) 100%
  );
  pointer-events: none;
}

/* Plain blending: a mix-blend-mode here would flatten the 3D scene and hide the edge. */
.glare {
  transform: translateZ(v-bind(glareDepth));
}

.glare-back {
  transform: rotateY(180deg) translateZ(v-bind(glareBackDepth));
}

.floor {
  background: radial-gradient(
    55% 50% at 50% 50%,
    rgb(242 238 230 / 0.16),
    transparent 75%
  );
}

.floor-shadow {
  background: radial-gradient(
    closest-side,
    rgb(0 0 0 / 0.95),
    rgb(0 0 0 / 0.5) 60%,
    transparent
  );
}
</style>
