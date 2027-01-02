<script setup lang="ts">
import type { CardListResponse } from '#shared/schemas/card-list'

const props = defineProps<{ selected?: string; character?: string }>()

/**
 * Versions per page, by the columns of the grid (3, 4 then 6, see its classes), so a page
 * ends on a full row: 5 rows of 3 on a phone, 4 of 4, then 3 of 6.
 */
const PAGE_SIZES = [
  { media: '(min-width: 1280px)', size: 18 },
  { media: '(min-width: 640px)', size: 16 },
  { media: 'all', size: 15 },
]
const SEARCH_DELAY_MS = 250

const route = useRoute()
const router = useRouter()
const { number } = useFormat()

// With no search in the URL, the character of the sleeve shown. Fruits and patterns have none:
// the search stays as it was.
const q = computed<string>((previous) =>
  route.query.q === undefined
    ? props.character || previous || ''
    : queryValue(route.query, 'q'),
)
const page = computed(() => Number(queryValue(route.query, 'page')) || 1)

const search = ref(q.value)
let timer: ReturnType<typeof setTimeout> | undefined
watch(search, (value) => {
  clearTimeout(timer)
  const typed = value.trim()
  if (typed === q.value) return
  timer = setTimeout(
    () =>
      // An erased search stays in the URL, or the character would come back.
      router.replace({
        query: { ...route.query, q: typed, page: undefined },
      }),
    SEARCH_DELAY_MS,
  )
})
watch(q, (value) => {
  if (value !== search.value.trim()) search.value = value
})
onBeforeUnmount(() => clearTimeout(timer))

const perPage = useMediaSize(PAGE_SIZES)
const { data: results, status } = await useFetch<CardListResponse>(
  '/api/cards',
  // One ref per value: a computed object is new at each change of the address, and would read
  // the same cards again for another sleeve.
  {
    query: {
      q: computed(() => q.value || undefined),
      page,
      limit: perPage,
      sort: 'rarity',
      order: 'desc',
    },
  },
)

function choose(id: string) {
  router.replace({ query: { ...route.query, card: id } })
}
</script>

<template>
  <section aria-labelledby="card-title">
    <h2 id="card-title" class="display text-2xl sm:text-3xl">
      {{ $t('sleeves.card') }}
    </h2>
    <div class="mt-6">
      <label for="sleeve-card-search" class="eyebrow mb-2 block">{{
        $t('sleeves.name')
      }}</label>
      <input
        id="sleeve-card-search"
        v-model="search"
        type="search"
        maxlength="100"
        placeholder="Luffy, Nami…"
        class="field"
      />
    </div>
    <p class="mt-3 font-mono text-xs text-muted" aria-live="polite">
      <template v-if="results">
        {{
          $t(
            'common.versionCount',
            { count: number(results.meta.total) },
            results.meta.total,
          )
        }}
      </template>
    </p>
    <ul
      class="mt-4 grid grid-cols-3 gap-3 transition-opacity sm:grid-cols-4 xl:grid-cols-6"
      :class="status === 'pending' && 'opacity-50'"
    >
      <li
        v-for="(item, index) in results?.data"
        :key="item.id"
        class="animate-rise"
        :style="{ animationDelay: `${Math.min(index, 12) * 35}ms` }"
      >
        <button
          type="button"
          class="group w-full cursor-pointer"
          :aria-pressed="item.id === selected"
          @click="choose(item.id)"
        >
          <span
            class="card-corners block overflow-hidden ring-2 transition-shadow"
            :class="
              item.id === selected
                ? 'ring-yolk'
                : 'ring-transparent group-hover:ring-line-strong'
            "
          >
            <CardImage :src="item.image" alt="" />
          </span>
          <span class="sr-only">{{ item.name }}</span>
          <span
            class="mt-1 block truncate font-mono text-[0.625rem] text-faint"
            >{{ item.id }}</span
          >
        </button>
      </li>
    </ul>
    <PaginationNav
      v-if="results"
      :page="results.meta.page"
      :limit="results.meta.limit"
      :total="results.meta.total"
      class="mt-6"
    />
  </section>
</template>
