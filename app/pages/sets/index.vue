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
const PROMOS = ['P', 'WT100', 'TR']

const families = computed(() => {
  const byPrefix = Map.groupBy(sets.value ?? [], (s) =>
    PROMOS.includes(s.code) ? 'P' : s.code.split('-')[0]!,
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
            (a, b) => PROMOS.indexOf(a.code) - PROMOS.indexOf(b.code),
          )
        : list
      ).map((s) => ({
        ...s,
        ...setName(s),
        heading: undefined,
        to: undefined,
      })),
    }))
  const eventFamilies = [
    { prefix: 'CS', kind: 'TOURNAMENT' },
    { prefix: 'GIFT', kind: 'PRODUCT' },
  ]
    .map(({ prefix, kind }) => ({
      prefix,
      list: (events.value ?? []).filter((e) => e.kind === kind),
    }))
    .filter(({ list }) => list.length)
    .map(({ prefix, list }) => ({
      prefix,
      label: t(`sets.families.${prefix}`),
      cards: list.reduce((n, e) => n + e.cardCount, 0),
      sets: list.toSorted(compareEvents).map((e) => {
        const { title, season, championship } = eventLabel(e.code, e.name)
        return {
          ...e,
          kind: championship
            ? splitSetName(e.name).kind
            : t(e.kind === 'PRODUCT' ? 'event.product' : 'event.tournament'),
          title: season ? t('event.season', { n: season }) : '',
          heading: title,
          releasedCount: e.cardCount,
          allCount: e.cardCount,
          releasedAt: null,
          to: `/events/${e.code}`,
        }
      }),
    }))
  const isStarter = (f: { prefix: string }) => f.prefix === 'ST'
  return [
    ...setFamilies.filter((f) => !isStarter(f)),
    ...eventFamilies,
    ...setFamilies.filter(isStarter),
  ]
})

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

    <SectionNav
      v-else
      :label="$t('sets.familiesLabel')"
      :sections="
        families.map((family) => ({
          id: `family-${family.prefix}`,
          label: family.label,
          count: family.sets.length,
        }))
      "
      class="sticky top-16 z-10 -mx-5 border-b border-line bg-page/95 px-5 sm:mx-0 sm:px-0"
    />

    <section
      v-for="family in families"
      :key="family.prefix"
      :aria-labelledby="`family-${family.prefix}`"
      class="scroll-mt-32 pt-14"
    >
      <SectionTitle
        :id="`family-${family.prefix}`"
        :title="family.label"
        :count="
          [
            $t(
              'common.setCount',
              { count: family.sets.length },
              family.sets.length,
            ),
            $t(
              'common.cardCount',
              { count: number(family.cards) },
              family.cards,
            ),
          ].join(' · ')
        "
        class="scroll-mt-32"
      />
      <ul
        class="mt-6 grid grid-cols-2 border-t border-l border-line sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5"
      >
        <li
          v-for="set in family.sets"
          :key="set.code"
          class="border-r border-b border-line"
        >
          <SetTile
            :set="set"
            :poster="family.prefix === 'CS' || family.prefix === 'GIFT'"
            :heading="set.heading"
            :to="set.to"
          />
        </li>
      </ul>
    </section>
  </div>
</template>
