<script setup lang="ts">
import type { ApiChangeKind } from '~/components/ApiChangeTag.vue'

const { date } = useFormat()

// Newest first, by the day it went online. A message puts the names of the API between
// backticks; the address stays out of it, where braces are placeholders.
const DAYS: {
  day: string
  changes: { key: string; kind: ApiChangeKind; name: string }[]
}[] = [
  {
    day: '2026-12-31',
    changes: [
      {
        key: 'sourceImageUrl',
        kind: 'breaking',
        name: 'imageUrl → sourceImageUrl',
      },
      { key: 'image', kind: 'added', name: 'image' },
      { key: 'releasedAt', kind: 'added', name: 'releasedAt' },
      { key: 'release', kind: 'changed', name: '/api/cards?sort=release' },
      {
        key: 'rarity',
        kind: 'added',
        name: '/api/cards?sort=rarity&order=desc',
      },
      { key: 'characters', kind: 'added', name: '/api/characters' },
      {
        key: 'characterFilter',
        kind: 'added',
        name: '/api/cards?character=zoro',
      },
      { key: 'characterField', kind: 'added', name: 'characters' },
    ],
  },
  {
    day: '2026-12-28',
    changes: [
      { key: 'attributes', kind: 'breaking', name: 'attribute → attributes' },
      { key: 'added', kind: 'added', name: '/api/cards?sort=added&order=desc' },
    ],
  },
  {
    day: '2026-12-27',
    changes: [
      {
        key: 'suggestedFor',
        kind: 'added',
        name: '/api/cards?suggestedFor=OP18-060',
      },
    ],
  },
  {
    day: '2026-12-26',
    changes: [
      {
        key: 'includeReleased',
        kind: 'changed',
        name: '/api/cards?set=OP-13&includeReleased=true',
      },
      {
        key: 'all',
        kind: 'added',
        name: '/api/sets/OP-13/cards?all=true',
      },
      { key: 'setOrder', kind: 'changed', name: '/api/cards?set=OP-13' },
    ],
  },
  {
    day: '2026-12-25',
    changes: [
      { key: 'products', kind: 'deleted', name: '/api/sets/{code}/products' },
    ],
  },
  {
    day: '2026-12-19',
    changes: [{ key: 'events', kind: 'added', name: '/api/events' }],
  },
  {
    day: '2026-12-17',
    changes: [
      { key: 'source', kind: 'deleted', name: 'source' },
      { key: 'ids', kind: 'added', name: '/api/cards?id=OP01-001,OP01-001_p1' },
      { key: 'traitMatch', kind: 'added', name: '/api/cards?traitMatch=any' },
      { key: 'firstSet', kind: 'added', name: '/api/cards?firstSet=OP-05' },
      { key: 'sleeves', kind: 'added', name: '/api/sleeves' },
      { key: 'maxValues', kind: 'changed', name: '/api/cards?id=…' },
    ],
  },
]

const { t } = useI18n()
usePageSeo(() => ({
  title: t('api.changes.seo.title'),
  description: t('api.changes.seo.description'),
}))
</script>

<template>
  <div class="shell pt-12 sm:pt-16">
    <PageHeader :eyebrow="$t('api.eyebrow')" :title="$t('api.changes.title')">
      <template #lead>
        <p>{{ $t('api.changes.lead') }}</p>
      </template>
      <template #aside>
        <NuxtLink to="/api-docs" class="btn btn-ghost">
          <span aria-hidden="true">←</span> {{ $t('api.swagger.docs') }}
        </NuxtLink>
      </template>
    </PageHeader>

    <ol class="divide-y divide-line">
      <li
        v-for="{ day, changes } in DAYS"
        :key="day"
        class="grid gap-x-12 gap-y-5 py-8 lg:grid-cols-[14rem_1fr]"
      >
        <h2 class="font-medium">
          <time :datetime="day">{{ date(day) }}</time>
        </h2>
        <ul class="min-w-0 space-y-6">
          <li v-for="change in changes" :key="change.key">
            <p class="flex flex-wrap items-center gap-x-3 gap-y-2">
              <ApiChangeTag :kind="change.kind" />
              <code class="font-mono text-sm break-all">{{ change.name }}</code>
            </p>
            <p class="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
              <template
                v-for="(part, index) in $t(
                  `api.changes.items.${change.key}`,
                ).split('`')"
                :key="index"
              >
                <code v-if="index % 2" class="font-mono text-shell">{{
                  part
                }}</code>
                <template v-else>{{ part }}</template>
              </template>
            </p>
          </li>
        </ul>
      </li>
    </ol>
  </div>
</template>
