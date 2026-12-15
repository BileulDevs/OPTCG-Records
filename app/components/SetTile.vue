<script setup lang="ts">
import type { SetResponse } from '#shared/schemas/card'

/**
 * A set in the sets grid: its code, card count, product kind and title over its product
 * image, set in a corner, dimmed and faded into the tile so the text stays readable; the
 * image lights up on hover. Promos show one of their cards instead; a championship its
 * poster, over the whole tile; a set without an image keeps the plain tile.
 */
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
    class="tile group relative isolate flex h-full min-h-40 flex-col justify-between gap-6 overflow-hidden p-5 transition-colors hover:bg-raised focus-visible:-outline-offset-2"
  >
    <template v-if="set.image && poster">
      <img
        :src="set.image"
        alt=""
        width="600"
        height="364"
        loading="lazy"
        decoding="async"
        class="pointer-events-none absolute inset-0 -z-10 size-full object-cover opacity-35 grayscale-[35%] transition-[opacity,filter,transform] duration-500 ease-[var(--ease-out-expo)] group-hover:scale-105 group-hover:opacity-70 group-hover:grayscale-0"
      />
      <span class="fade pointer-events-none absolute inset-0 -z-10" />
    </template>
    <template v-else-if="set.image">
      <!-- A card image (promos) sits in the same square as a product image, centered at
           the height a product takes in it, so both tiles look alike. -->
      <span
        class="pointer-events-none absolute -right-6 -bottom-8 -z-10 flex aspect-square h-[130%] items-center justify-center opacity-35 grayscale-[35%] transition-[opacity,filter,transform] duration-500 ease-[var(--ease-out-expo)] group-hover:scale-105 group-hover:opacity-70 group-hover:grayscale-0"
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
    <span class="flex items-start justify-between gap-3">
      <span
        class="display transition-colors group-hover:text-yolk"
        :class="
          // A championship code (CS-25-26) is twice as long as OP-01: one line, smaller.
          // A code or years on one line; a long one (CS-25-26) smaller. A name may wrap.
          heading && heading.length > 9
            ? 'text-xl leading-tight sm:text-2xl'
            : (heading ?? set.code).length > 7
              ? 'text-xl whitespace-nowrap sm:text-2xl'
              : 'text-2xl whitespace-nowrap sm:text-3xl'
        "
        >{{ heading ?? set.code }}</span
      >
      <span
        class="mt-1 text-right font-mono text-[0.6875rem] text-muted tabular-nums transition-opacity duration-300 group-hover:opacity-0"
      >
        {{ set.releasedCount }}
        <span v-if="set.productCount" class="block text-faint">{{
          $t('sets.productCount', { count: set.productCount }, set.productCount)
        }}</span>
      </span>
    </span>
    <span class="space-y-1">
      <span v-if="set.kind" class="eyebrow block text-[0.625rem] text-faint">{{
        set.kind
      }}</span>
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

/* Darker on the left and at the bottom, where the text sits. */
.fade {
  background:
    linear-gradient(90deg, var(--tile) 30%, transparent 85%),
    linear-gradient(0deg, var(--tile) 0%, transparent 55%);
}
</style>
