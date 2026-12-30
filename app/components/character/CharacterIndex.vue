<script setup lang="ts">
import type { CharacterItem } from '#shared/schemas/character'

const props = defineProps<{
  characters: Pick<CharacterItem, 'slug' | 'name' | 'cardCount'>[]
}>()

const { number } = useFormat()
const letters = computed(() =>
  [...Map.groupBy(props.characters, ({ name }) => name[0]!.toUpperCase())].map(
    ([label, list]) => ({ id: `letter-${label}`, label, list }),
  ),
)
</script>

<template>
  <div>
    <SectionNav
      :label="$t('characters.index')"
      :sections="letters"
      class="sticky top-16 z-10 -mx-5 border-y border-line bg-page/95 px-5 sm:mx-0 sm:px-0"
    />
    <section
      v-for="letter in letters"
      :id="letter.id"
      :key="letter.id"
      :aria-labelledby="`${letter.id}-title`"
      class="grid scroll-mt-28 gap-x-8 gap-y-4 border-b border-line py-8 md:grid-cols-[6rem_1fr]"
    >
      <h2
        :id="`${letter.id}-title`"
        class="display text-4xl leading-none text-faint"
      >
        {{ letter.label }}
      </h2>
      <ul
        class="columns-2 gap-x-8 text-sm *:break-inside-avoid sm:columns-3 xl:columns-4 [&_a]:inline-block [&_a]:scroll-mt-32 [&_a]:py-1 [&_a]:wrap-anywhere [&_a]:transition-colors [&_a]:hover:text-yolk [&_small]:font-mono [&_small]:text-xs [&_small]:text-muted"
      >
        <li v-for="character in letter.list" :key="character.slug">
          <NuxtLink :to="`/characters/${character.slug}`"
            >{{ character.name }}
            <small>{{ number(character.cardCount) }}</small></NuxtLink
          >
        </li>
      </ul>
    </section>
  </div>
</template>
