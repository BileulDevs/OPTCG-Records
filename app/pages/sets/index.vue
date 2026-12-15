<script setup lang="ts">
import type { EventResponse, SetResponse } from '#shared/schemas/card'

const [{ data: sets, error }, { data: events }] = await Promise.all([
  useFetch<SetResponse[]>('/api/sets'),
  useFetch<EventResponse[]>('/api/events'),
])

const { t, te } = useI18n()
const setName = useSetName()
const { number } = useFormat()

/** Product families, by the prefix of the set code; unknown prefixes go last. */
const FAMILIES = ['OP', 'EB', 'PRB', 'P', 'ST']
/** The "Others" family (prefix P): promos, then the WORLD TOP 100 Leader, then trophies. */
const OTHERS = ['P', 'WT100', 'TR']

const families = computed(() => {
  const byPrefix = Map.groupBy(sets.value ?? [], (s) =>
    OTHERS.includes(s.code) ? 'P' : s.code.split('-')[0]!,
  )
  const order = FAMILIES
  const setFamilies = [...byPrefix]
    .sort(
      ([a], [b]) =>
        (order.indexOf(a) + 1 || order.length + 1) -
        (order.indexOf(b) + 1 || order.length + 1),
    )
    .map(([prefix, list]) => ({
      prefix,
      label: te(`sets.families.${prefix}`)
        ? t(`sets.families.${prefix}`)
        : prefix,
      cards: list.reduce((n, s) => n + s.cardCount, 0),
      sets: (prefix === 'P'
        ? list.toSorted(
            (a, b) => OTHERS.indexOf(a.code) - OTHERS.indexOf(b.code),
          )
        : list
      ).map((s) => ({
        ...s,
        ...setName(s),
        heading: undefined,
        to: undefined,
      })),
    }))
  if (!events.value?.length) return setFamilies
  // Championships and tournaments are events, not sets: their tiles lead to the event
  // page, the championship seasons first.
  return [
    ...setFamilies,
    {
      prefix: 'CS',
      label: t('sets.families.CS'),
      cards: events.value.reduce((n, e) => n + e.cardCount, 0),
      sets: events.value
        .toSorted(
          (a, b) =>
            Number(!a.code.startsWith('CS-')) -
            Number(!b.code.startsWith('CS-')),
        )
        .map((e) => {
          // A championship: its years as the big text, its season under ("2025-2026",
          // "Season 1"). A tournament series: its name.
          const { title, season, championship } = eventLabel(e.code, e.name)
          return {
            ...e,
            kind: championship
              ? splitSetName(e.name).kind
              : t('event.tournament'),
            title: season ? t('event.season', { n: season }) : '',
            heading: title,
            releasedCount: e.cardCount,
            productCount: 0,
            releasedAt: null,
            to: `/events/${e.code}`,
          }
        }),
    },
  ]
})

// The family being read, highlighted in the bar. Reading line: under the header and the
// sticky bar, where a jump puts a family title (scroll-mt-32).
const { active, select } = useScrollSpy(
  () => families.value.map((f) => `family-${f.prefix}`),
  140,
)

/** A smooth scroll to a family, for this bar only; instant when motion is reduced. */
function jump(id: string) {
  select(id)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  document
    .getElementById(id)
    ?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
  // The hash, without a jump; vue-router's entry state is kept.
  history.replaceState(history.state, '', `#${id}`)
}

usePageSeo(() => ({
  title: t('sets.title'),
  description: t('sets.seo.description'),
}))
</script>

<template>
  <div class="shell pt-12 sm:pt-16">
    <PageHeader :eyebrow="$t('sets.eyebrow')" :title="$t('sets.title')">
      <template #aside>
        <p class="max-w-md text-muted">{{ $t('sets.intro') }}</p>
      </template>
    </PageHeader>

    <StatePanel
      v-if="error"
      tone="error"
      :title="$t('sets.loadError')"
      class="mt-10"
    >
      <p>{{ $t('common.retryLater') }}</p>
    </StatePanel>

    <nav
      v-else
      :aria-label="$t('sets.familiesLabel')"
      class="sticky top-16 z-10 -mx-5 overflow-x-auto border-b border-line bg-page/95 px-5 [scrollbar-width:none] sm:mx-0 sm:px-0"
    >
      <ul class="flex gap-6 py-4 font-mono text-xs whitespace-nowrap">
        <li v-for="family in families" :key="family.prefix">
          <a
            :href="`#family-${family.prefix}`"
            class="transition-colors hover:text-yolk"
            :class="
              active === `family-${family.prefix}` ? 'text-yolk' : 'text-muted'
            "
            :aria-current="
              active === `family-${family.prefix}` ? 'location' : undefined
            "
            @click.prevent="jump(`family-${family.prefix}`)"
          >
            {{ family.label }}
            <span class="text-faint">{{ family.sets.length }}</span>
          </a>
        </li>
      </ul>
    </nav>

    <section
      v-for="family in families"
      :key="family.prefix"
      :aria-labelledby="`family-${family.prefix}`"
      class="scroll-mt-32 pt-14"
    >
      <h2
        :id="`family-${family.prefix}`"
        class="flex scroll-mt-32 items-baseline gap-4"
      >
        <span class="display text-2xl sm:text-3xl">{{ family.label }}</span>
        <span class="font-mono text-xs text-muted">
          {{
            $t(
              'common.setCount',
              { count: family.sets.length },
              family.sets.length,
            )
          }}
          ·
          {{
            $t(
              'common.cardCount',
              { count: number(family.cards) },
              family.cards,
            )
          }}
        </span>
      </h2>
      <ul
        class="mt-6 grid grid-cols-2 border-t border-l border-line sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
      >
        <li
          v-for="set in family.sets"
          :key="set.code"
          class="border-r border-b border-line"
        >
          <!-- A championship shows its poster, a landscape image, and leads to its event. -->
          <SetTile
            :set="set"
            :poster="family.prefix === 'CS'"
            :heading="set.heading"
            :to="set.to"
          />
        </li>
      </ul>
    </section>
  </div>
</template>
