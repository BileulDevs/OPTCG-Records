<script setup lang="ts">
import type { SetResponse } from '#shared/schemas/card'

defineProps<{
  set: SetResponse & { kind: string | null; title: string | null }
  /** The image is a landscape poster: it covers the tile. */
  poster?: boolean
  /** Big text of the tile; the set code by default. */
  heading?: string
  /** Where the tile leads; the set page by default. */
  to?: string
}>()
</script>

<template>
  <NuxtLink
    :to="to ?? `/sets/${set.code}`"
    class="tile group relative isolate flex h-full min-h-40 flex-col justify-between gap-6 overflow-hidden p-4 transition-colors sm:p-5 hover:bg-raised focus-visible:-outline-offset-2"
  >
    <template v-if="set.image && poster">
      <img
        :src="set.image"
        alt=""
        width="600"
        height="364"
        loading="lazy"
        decoding="async"
        class="pointer-events-none absolute inset-0 -z-10 size-full object-cover opacity-75 max-md:object-[88%] transition-[opacity,filter,transform] duration-500 ease-[var(--ease-out-expo)] group-hover:scale-105 md:opacity-35 md:grayscale-[35%] md:group-hover:opacity-70 md:group-hover:grayscale-0"
      />
      <span class="fade pointer-events-none absolute inset-0 -z-10" />
    </template>
    <template v-else-if="set.image">
      <span
        class="pointer-events-none absolute -z-10 flex aspect-square items-center justify-center max-md:top-[44%] max-md:left-1/2 max-md:h-[108%] max-md:-translate-1/2 md:-right-6 md:-bottom-8 md:h-[130%] opacity-75 transition-[opacity,filter,transform] duration-500 ease-[var(--ease-out-expo)] group-hover:scale-105 md:opacity-35 md:grayscale-[35%] md:group-hover:opacity-70 md:group-hover:grayscale-0"
      >
        <img
          v-if="set.image.startsWith('/images/cards/')"
          :src="set.image"
          alt=""
          width="600"
          height="838"
          loading="lazy"
          decoding="async"
          class="h-[82%] w-auto rounded-[4%/3%]"
        />
        <img
          v-else
          :src="set.image"
          alt=""
          width="670"
          height="670"
          loading="lazy"
          decoding="async"
          class="h-full w-auto max-w-none"
        />
      </span>
      <span class="fade pointer-events-none absolute inset-0 -z-10" />
    </template>
    <span class="shade-top flex items-start justify-between gap-3">
      <!-- The names of the products and events are in English in every language. -->
      <span
        lang="en"
        class="display min-w-0 wrap-break-word hyphens-auto transition-colors group-hover:text-yolk"
        :class="
          // A code or years on one line; a long one (CS-25-26) smaller. A name may wrap.
          heading && !/^\d/.test(heading)
            ? 'text-sm leading-tight max-[359px]:text-xs md:text-lg'
            : (heading ?? set.code).length > 7
              ? 'text-lg whitespace-nowrap max-[359px]:text-[0.9375rem] md:text-2xl'
              : 'text-2xl whitespace-nowrap max-[374px]:text-lg md:text-3xl'
        "
        >{{ heading ?? set.code }}</span
      >
      <span
        class="mt-1 shrink-0 text-right font-mono text-[0.6875rem] text-muted tabular-nums transition-opacity duration-300 group-hover:opacity-0"
        :class="
          heading &&
          'max-md:absolute max-md:right-4 max-md:bottom-9 min-[360px]:max-md:bottom-4 sm:max-md:right-5 sm:max-md:bottom-5'
        "
      >
        {{ set.releasedCount }}
      </span>
    </span>
    <span class="shade-bottom space-y-1">
      <span
        v-if="set.kind"
        class="eyebrow block text-[0.625rem] text-muted md:text-faint"
        >{{ set.kind }}</span
      >
      <span class="line-clamp-2 block text-sm leading-snug text-shell/85">
        {{ set.title ?? $t('sets.unnamed') }}
      </span>
    </span>
  </NuxtLink>
</template>

<style scoped>
/* The fade takes the tile color, which changes on hover. */
.tile {
  --tile: var(--color-page);
}
.tile:hover {
  --tile: var(--color-raised);
}

.fade {
  background:
    linear-gradient(90deg, var(--tile) 30%, transparent 85%),
    linear-gradient(0deg, var(--tile) 0%, transparent 55%);
}

/* On a phone the picture fills the tile, so the shade is behind the texts only. */
@media (width < 48rem) {
  .fade {
    background: color-mix(in srgb, var(--tile) 20%, transparent);
  }

  .shade-top,
  .shade-bottom {
    --pad: 1rem;
    margin: calc(-1 * var(--pad));
    padding: var(--pad);
  }

  .shade-top {
    padding-bottom: 1.375rem;
    margin-bottom: -1.375rem;
    background: linear-gradient(
      180deg,
      color-mix(in srgb, var(--tile) 85%, transparent),
      color-mix(in srgb, var(--tile) 62%, transparent) 72%,
      transparent
    );
  }

  .shade-bottom {
    --rise: 1.625rem;
    padding-top: var(--rise);
    margin-top: calc(-1 * var(--rise));
    background: linear-gradient(
      0deg,
      var(--tile),
      color-mix(in srgb, var(--tile) 86%, transparent) calc(100% - 1.625rem),
      transparent
    );
  }
}

/* The card count is above the label there. */
@media (width < 22.5rem) {
  .shade-bottom {
    --rise: 3rem;
  }
}

@media (40rem <= width < 48rem) {
  .shade-top,
  .shade-bottom {
    --pad: 1.25rem;
  }
}
</style>
