<script setup lang="ts">
const { date } = useFormat()

// Newest first, by the day it went online. A message puts the names of the API between
// backticks; the address stays out of it, where braces are placeholders.
const DAYS = [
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
      { key: 'products', kind: 'breaking', name: '/api/sets/{code}/products' },
    ],
  },
  {
    day: '2026-12-19',
    changes: [{ key: 'events', kind: 'added', name: '/api/events' }],
  },
  {
    day: '2026-12-17',
    changes: [
      { key: 'source', kind: 'breaking', name: 'source' },
      { key: 'ids', kind: 'added', name: '/api/cards?id=OP01-001,OP01-001_p1' },
      { key: 'traitMatch', kind: 'added', name: '/api/cards?traitMatch=any' },
      { key: 'firstSet', kind: 'added', name: '/api/cards?firstSet=OP-05' },
      { key: 'sleeves', kind: 'added', name: '/api/sleeves' },
      { key: 'maxValues', kind: 'changed', name: '/api/cards?id=…' },
    ],
  },
]
</script>

<template>
  <section
    id="changes"
    aria-labelledby="changes-title"
    class="scroll-mt-24 pt-20"
  >
    <h2 id="changes-title" class="display text-2xl sm:text-3xl">
      {{ $t('api.changes.title') }}
    </h2>
    <p class="mt-4 max-w-2xl leading-relaxed text-muted">
      {{ $t('api.changes.lead') }}
    </p>
    <ol class="mt-8 divide-y divide-line border-y border-line">
      <li
        v-for="{ day, changes } in DAYS"
        :key="day"
        class="grid gap-x-12 gap-y-5 py-8 lg:grid-cols-[14rem_1fr]"
      >
        <h3 class="font-medium">
          <time :datetime="day">{{ date(day) }}</time>
        </h3>
        <ul class="min-w-0 space-y-6">
          <li v-for="change in changes" :key="change.key">
            <p class="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span
                class="rounded-[4px] border px-2 py-0.5 text-xs"
                :class="
                  change.kind === 'breaking'
                    ? 'border-yolk bg-yolk font-medium text-on-yolk'
                    : 'border-line-strong text-muted'
                "
                >{{ $t(`api.changes.kinds.${change.kind}`) }}</span
              >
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
  </section>
</template>
