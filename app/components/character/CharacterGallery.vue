<script setup lang="ts">
import type { CharacterItem } from '#shared/schemas/character'

const props = defineProps<{
  characters: Pick<
    CharacterItem,
    'slug' | 'name' | 'uniqueCount' | 'cardCount' | 'image'
  >[]
}>()

/** Full rows of 3, 4 or 6. */
const PAGE_SIZE = 60
/** The first row of a phone. */
const EAGER_TILES = 3
/** Those that fill the screen of a computer appear one after the other. */
const RISING_TILES = 24

const route = useRoute()
const nuxtApp = useNuxtApp()

const sorted = computed(() =>
  props.characters.toSorted(
    (a, b) => b.cardCount - a.cardCount || b.uniqueCount - a.uniqueCount,
  ),
)
const page = computed(() => {
  const asked = Math.trunc(Number(queryValue(route.query, 'page'))) || 1
  const last = Math.ceil(sorted.value.length / PAGE_SIZE)
  return Math.min(Math.max(asked, 1), last)
})
const tiles = computed(() =>
  sorted.value.slice((page.value - 1) * PAGE_SIZE, page.value * PAGE_SIZE),
)

/** Back on this page, whose tiles in sight may be the last ones: they do not wait their turn. */
const isBack = () =>
  import.meta.client && !nuxtApp.isHydrating && Boolean(history.state?.forward)
const rises = ref(!isBack())
// A search stays on the same entry of the history, which still says that one came back to it.
watch(
  () => [queryValue(route.query, 'q'), page.value],
  ([q], [lastQ]) => {
    rises.value = q !== lastQ || !isBack()
  },
)
</script>

<template>
  <section
    id="results"
    :aria-label="$t('results.label')"
    class="scroll-mt-28 space-y-12"
  >
    <!-- Each tile draws its four lines, over those of the tiles beside it: lines of the list
         itself would show before the tiles. Other tiles make another list (its key), so that those
         already in the last one rise too. -->
    <ul
      :key="tiles.map(({ slug }) => slug).join()"
      class="grid grid-cols-3 pt-px pl-px sm:grid-cols-4 lg:grid-cols-6"
    >
      <li
        v-for="(character, index) in tiles"
        :key="character.slug"
        class="-mt-px -ml-px border border-line"
        :class="{ 'animate-rise': rises }"
        :style="{ animationDelay: `${Math.min(index, RISING_TILES) * 35}ms` }"
      >
        <CharacterTile :character="character" :eager="index < EAGER_TILES" />
      </li>
    </ul>
    <PaginationNav :page="page" :limit="PAGE_SIZE" :total="sorted.length" />
  </section>
</template>
