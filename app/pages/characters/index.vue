<script setup lang="ts">
import type { CharacterItem } from '#shared/schemas/character'
import { searchKey } from '#shared/search'

// The two tabs are this one page: it stays in place, with its search, from one to the other.
definePageMeta({ path: '/characters/:view(a-z)?', key: 'characters' })

const { data: characters, error } = await useFetch('/api/characters', {
  transform: (list: CharacterItem[]) =>
    list.map(({ slug, name, otherNames, uniqueCount, cardCount, image }) => ({
      slug,
      name,
      otherNames,
      uniqueCount,
      cardCount,
      image,
    })),
})

const route = useRoute()
const router = useRouter()
const isIndex = computed(() => route.params.view === 'a-z')

// Kept in the address, so that coming back from a character finds the search again.
const q = computed(() => queryValue(route.query, 'q'))
const search = ref(q.value)
const SEARCH_DELAY_MS = 250
let timer: ReturnType<typeof setTimeout> | undefined
watch(search, (text) => {
  clearTimeout(timer)
  timer = text === q.value ? undefined : setTimeout(apply, SEARCH_DELAY_MS)
})
function apply() {
  timer = undefined
  router.replace({ query: { q: search.value || undefined } })
}
watch(q, (text) => {
  // Letters typed since then are on their way.
  if (!timer) search.value = text
})
// The search would take the place of the page that is opening.
onBeforeRouteLeave(() => clearTimeout(timer))

const matches = computed(() => {
  const key = searchKey(q.value)
  return (characters.value ?? []).filter(({ name, otherNames }) =>
    searchKey([name, ...otherNames].join(' ')).includes(key),
  )
})

const { t } = useI18n()
const { number } = useFormat()
const tabs = computed(() => {
  const query = { q: search.value || undefined }
  return [
    { to: { path: '/characters', query }, label: t('characters.gallery') },
    { to: { path: '/characters/a-z', query }, label: t('characters.index') },
  ]
})

usePageSeo(() => {
  const seo = isIndex.value ? 'characters.indexSeo' : 'characters.seo'
  return {
    title: t(`${seo}.title`),
    description: t(`${seo}.description`, {
      count: number(characters.value?.length ?? 0),
    }),
  }
})
// The characters are all in the list from A to Z: the other pages only repeat them.
useSeoMeta({
  robots: () =>
    Number(queryValue(route.query, 'page')) > 1 ? 'noindex, follow' : undefined,
})
</script>

<template>
  <div class="shell pt-12 sm:pt-16">
    <PageHeader
      :eyebrow="$t('characters.eyebrow')"
      :title="$t('characters.title')"
    >
      <template #aside>
        <p class="max-w-md text-muted">{{ $t('characters.intro') }}</p>
      </template>
    </PageHeader>

    <StatePanel
      v-if="error"
      tone="error"
      :title="$t('characters.loadError')"
      class="mt-10"
    >
      <p>{{ $t('common.retryLater') }}</p>
    </StatePanel>

    <template v-else>
      <PageTabs :label="$t('characters.views')" :tabs="tabs">
        <p class="py-2 font-mono text-xs text-muted" aria-live="polite">
          {{
            $t(
              'characters.count',
              { count: number(matches.length) },
              matches.length,
            )
          }}
        </p>
      </PageTabs>

      <form
        role="search"
        class="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 py-6"
        @submit.prevent
      >
        <div class="w-full max-w-md">
          <label for="character-search" class="eyebrow mb-2 block">{{
            $t('characters.search')
          }}</label>
          <input
            id="character-search"
            v-model="search"
            name="q"
            type="search"
            maxlength="100"
            placeholder="Luffy, Nami, Kaido…"
            class="field"
          />
        </div>
        <p v-if="isIndex" class="font-mono text-xs text-muted">
          {{ $t('characters.indexHint') }}
        </p>
      </form>

      <StatePanel v-if="!matches.length" :title="$t('characters.noMatch')" />
      <CharacterIndex v-else-if="isIndex" :characters="matches" />
      <CharacterGallery v-else :characters="matches" />

      <BackToTop />
    </template>
  </div>
</template>
