<script setup lang="ts">
/**
 * A card to turn in 3D, in CSS only (no WebGL). It makes one turn to the left on arrival,
 * leans toward the mouse on hover with a point of light, can be grabbed and flung in any
 * direction (with inertia), then springs back exactly face up. It shows the back of its
 * type, has a paper edge made of stacked slices, and casts a shadow on a lit floor.
 * The physics lives in useCardSpin, the geometry in utils/card-viewer-geometry.
 * With a sleeve, the card sits under glossy plastic and the back shows the sleeve's art;
 * showBack makes it rest back up instead of face up.
 */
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

const { onPointerDown, onPointerMove, onPointerUp, onPointerLeave, onKey } =
  useCardSpin(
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
      class="relative cursor-grab touch-pan-y [perspective:1600px] focus-visible:outline-offset-8 active:cursor-grabbing"
      tabindex="0"
      role="img"
      :aria-label="$t('card.viewerLabel', { alt })"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
      @pointerleave="onPointerLeave"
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
        <!-- A sleeve has square corners; the card inside keeps its rounded ones. -->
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
            <CardImage :src="src" alt="" eager />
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
          <div class="face-front [backface-visibility:hidden]">
            <CardImage :src="src" alt="" eager />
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
        <!-- The same light on the back: the sleeve's art, or the card back. -->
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

/* The silver lining of the sleeve's back, seen through the clear front around the card. */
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

/* The flat part of the clear front sheet: a gloss over the card (the curl draws the edge). */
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

/* A faintly lit floor, so the shadow reads on a dark page. */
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
