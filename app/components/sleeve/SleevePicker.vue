<script setup lang="ts">
// The sleeves to choose from, searched by name or character and paged here: the whole
// list is already loaded. The choice and the page live in the URL (?sleeve=…&sleevePage=2).
import type { SleeveResponse } from '#shared/schemas/sleeve'
import { searchKey } from '#shared/search'

const props = defineProps<{
  sleeves: SleeveResponse[]
  selected?: string
}>()

/**
 * Sleeves per page, by the columns of the grid (3, 4 then 5, see its classes), so a page
 * always ends on a full row: 3 rows of 3 on a phone, 2 rows of 4, then 2 rows of 5.
 */
const PAGE_SIZES = [
  { media: '(min-width: 1280px)', size: 10 },
  { media: '(min-width: 640px)', size: 8 },
  { media: 'all', size: 9 },
]

const route = useRoute()
const router = useRouter()

const search = ref('')
const shown = computed(() => {
  const key = searchKey(search.value)
  return props.sleeves.filter((s) =>
    searchKey(`${s.name} ${s.character ?? ''}`).includes(key),
  )
})
const perPage = useMediaSize(PAGE_SIZES)

// A new search starts back on its first page.
const page = computed(() => {
  const pages = Math.max(Math.ceil(shown.value.length / perPage.value), 1)
  return Math.min(Number(queryValue(route.query, 'sleevePage')) || 1, pages)
})
const paged = computed(() =>
  shown.value.slice(
    (page.value - 1) * perPage.value,
    page.value * perPage.value,
  ),
)
watch(search, () =>
  router.replace({ query: { ...route.query, sleevePage: undefined } }),
)

// A new sleeve shows its character: the card picked for the last one goes.
function choose(slug: string) {
  router.replace({ query: { ...route.query, sleeve: slug, card: undefined } })
}
</script>

<template>
  <section aria-labelledby="sleeve-title">
    <h2 id="sleeve-title" class="flex items-baseline gap-4">
      <span class="display text-2xl sm:text-3xl">{{
        $t('sleeves.sleeve')
      }}</span>
      <span class="font-mono text-xs text-muted">{{ shown.length }}</span>
    </h2>
    <div class="mt-6">
      <label for="sleeve-search" class="eyebrow mb-2 block">{{
        $t('sleeves.name')
      }}</label>
      <input
        id="sleeve-search"
        v-model="search"
        type="search"
        maxlength="100"
        placeholder="Enel, Luffy…"
        class="field"
      />
    </div>
    <p v-if="sleeves.length && !shown.length" class="mt-4 text-sm text-muted">
      {{ $t('sleeves.noMatch') }}
    </p>
    <ul class="mt-6 grid grid-cols-3 gap-4 sm:grid-cols-4 xl:grid-cols-5">
      <li
        v-for="(s, index) in paged"
        :key="s.slug"
        class="animate-rise"
        :style="{ animationDelay: `${Math.min(index, 12) * 35}ms` }"
      >
        <button
          type="button"
          class="group w-full cursor-pointer text-left"
          :aria-pressed="s.slug === selected"
          :title="s.name"
          @click="choose(s.slug)"
        >
          <span
            class="block aspect-[600/838] overflow-hidden bg-raised-2 ring-2 transition-shadow"
            :class="
              s.slug === selected
                ? 'ring-yolk'
                : 'ring-transparent group-hover:ring-line-strong'
            "
          >
            <!-- Not CardImage: a sleeve has square corners. -->
            <img
              v-if="s.image"
              :src="s.image"
              alt=""
              width="600"
              height="838"
              loading="lazy"
              decoding="async"
              class="h-full w-full object-cover"
            />
          </span>
          <span class="mt-2 block truncate text-center text-xs text-muted">{{
            s.character ?? s.name
          }}</span>
        </button>
      </li>
    </ul>
    <PaginationNav
      :page="page"
      :limit="perPage"
      :total="shown.length"
      param="sleevePage"
      class="mt-6"
    />
  </section>
</template>
