<script setup lang="ts">
import type { CharacterItem } from '#shared/schemas/character'

const props = defineProps<{
  character: Pick<
    CharacterItem,
    'slug' | 'name' | 'uniqueCount' | 'cardCount' | 'image'
  >
  eager?: boolean
}>()

const { number } = useFormat()
const lines = computed(() => titleLines(props.character.name))

// On a slow connection, those of a page already left would hold back the pictures of the next one.
const image = useTemplateRef('image')
onBeforeUnmount(() => {
  if (!image.value?.complete) image.value?.removeAttribute('src')
})
</script>

<template>
  <!-- The picture is cropped to the face, above the text and the watermark of the card. -->
  <NuxtLink
    :to="`/characters/${character.slug}`"
    class="group @container relative isolate flex aspect-[3/4] flex-col justify-end overflow-hidden bg-raised-2 p-2.5 focus-visible:-outline-offset-2 sm:aspect-[4/5] sm:p-4"
  >
    <img
      ref="image"
      :src="character.image"
      alt=""
      width="600"
      height="838"
      :loading="eager ? 'eager' : 'lazy'"
      :fetchpriority="eager ? 'high' : undefined"
      decoding="async"
      class="absolute -top-[14%] left-1/2 -z-20 h-auto w-[165%] max-w-none origin-[50%_30%] -translate-x-1/2 transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-108"
    />
    <span
      class="absolute inset-0 -z-10 bg-linear-to-t from-page from-14% via-page/85 via-38% to-transparent to-68% @max-[7.5rem]:via-46% @max-[7.5rem]:to-78%"
    />
    <span
      v-for="line in lines"
      :key="line.text"
      lang="en"
      class="block whitespace-nowrap transition-colors group-hover:text-yolk"
      :class="
        line.isMain
          ? 'display text-[min(1.375rem,calc(100cqi/var(--width)))] leading-tight'
          : 'truncate text-[0.6875rem] leading-tight text-shell/80 sm:text-xs'
      "
      :style="{ '--width': titleWidth(line.text) }"
      >{{ line.text }}</span
    >
    <span
      class="mt-1 flex flex-col font-mono text-[0.625rem] whitespace-pre text-muted sm:text-[0.6875rem] @min-[10.2rem]:flex-row"
    >
      <span>{{
        $t(
          'common.cardCount',
          { count: number(character.uniqueCount) },
          character.uniqueCount,
        )
      }}</span>
      <span class="@min-[10.2rem]:before:content-['_·_']">{{
        $t(
          'common.versionCount',
          { count: number(character.cardCount) },
          character.cardCount,
        )
      }}</span>
    </span>
  </NuxtLink>
</template>
