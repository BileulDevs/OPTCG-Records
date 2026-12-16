<script setup lang="ts">
import { BLOCK_EXCEPTIONS_URL, BLOCK_RULES_URL } from '#shared/block-rotation'
import type { RotationResponse } from '#shared/schemas/restrictions'

const STATUS_CLASSES = {
  out: 'border-op-red/40 bg-op-red/10 text-op-red',
  last: 'border-yolk/40 bg-yolk/10 text-yolk',
  legal: 'border-op-blue/40 bg-op-blue/10 text-op-blue',
} as const

const { data, error } = await useFetch<RotationResponse>(
  '/api/restrictions/blocks',
)
const { t } = useI18n()
const { date } = useFormat()

/** ["OP-01", "OP-02", "ST-01"] → "OP-01 → OP-02 · ST-01": the first and last set of a family. */
function setRanges(sets: string[]): string {
  return ['OP', 'EB', 'ST']
    .map((family) => sets.filter((set) => set.startsWith(family)))
    .filter((list) => list.length)
    .map((list) => [...new Set([list[0], list.at(-1)])].join(' → '))
    .join(' · ')
}

const oldest = computed(() => data.value?.season.blocks[0] ?? 0)
const blocks = computed(() =>
  (data.value?.blocks ?? []).map(({ block, allowedUntil, sets }) => {
    const status =
      block < oldest.value ? 'out' : block === oldest.value ? 'last' : 'legal'
    return {
      block,
      status,
      sets: setRanges(sets),
      when: t('blocks.until', { date: date(allowedUntil) }),
    } as const
  }),
)
/** Last day of the block a card counts as. */
const untilOf = (block: string) => {
  const day = data.value?.blocks.find((b) => String(b.block) === block)
  return day ? date(day.allowedUntil) : ''
}

// First the cards whose own block has left, still legal; then those already safe from a
// later rotation.
const rescued = computed(() =>
  (data.value?.exceptions ?? []).filter(
    (e) => e.block !== 'X' && Number(e.block) < oldest.value,
  ),
)
const safe = computed(() =>
  (data.value?.exceptions ?? []).filter((e) => !rescued.value.includes(e)),
)
const groups = computed(() =>
  [
    { key: 'rescued', cards: rescued.value },
    { key: 'safe', cards: safe.value },
  ].filter((g) => g.cards.length),
)

usePageSeo(() => ({
  title: t('blocks.title'),
  description: t('blocks.seo.description'),
}))
</script>

<template>
  <div class="shell pt-12 sm:pt-16">
    <PageHeader :eyebrow="$t('banlist.eyebrow')" :title="$t('blocks.title')">
      <template #lead>
        <p>{{ $t('blocks.lead') }}</p>
      </template>
    </PageHeader>
    <RestrictionTabs />

    <StatePanel
      v-if="error || !data"
      tone="error"
      :title="$t('blocks.loadError')"
      class="mt-10"
    >
      <p>{{ $t('common.retryLater') }}</p>
    </StatePanel>

    <template v-else>
      <section aria-labelledby="season-title" class="pt-14">
        <h2 id="season-title" class="display text-2xl sm:text-3xl">
          {{ $t('blocks.season') }}
        </h2>
        <p class="mt-2 max-w-2xl text-sm text-muted">
          {{
            $t('blocks.seasonHint', {
              from: date(data.season.from),
              until: date(data.season.until),
            })
          }}
        </p>
        <ul class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <li
            v-for="entry in blocks"
            :key="entry.block"
            class="flex items-start gap-5 border border-line p-5"
          >
            <BlockIcon
              :block="entry.block"
              class="h-20 w-auto shrink-0"
              :class="entry.status === 'out' ? 'text-faint' : 'text-shell'"
            />
            <div class="min-w-0 space-y-2">
              <p
                class="inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[0.6875rem]"
                :class="STATUS_CLASSES[entry.status]"
              >
                {{ $t(`blocks.status.${entry.status}`) }}
              </p>
              <p class="text-sm">{{ entry.when }}</p>
              <p
                v-if="entry.sets"
                class="font-mono text-[0.6875rem] leading-relaxed text-muted"
              >
                {{ entry.sets }}
              </p>
            </div>
          </li>
          <li class="flex items-start gap-5 border border-line p-5">
            <BlockIcon block="X" class="h-20 w-auto shrink-0 text-shell" />
            <div class="min-w-0 space-y-2">
              <p
                class="inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[0.6875rem]"
                :class="STATUS_CLASSES.legal"
              >
                {{ $t('blocks.status.legal') }}
              </p>
              <p class="text-sm">{{ $t('blocks.noLimit') }}</p>
              <p class="text-xs leading-relaxed text-muted">
                {{ $t('blocks.xHint') }}
              </p>
            </div>
          </li>
        </ul>
        <ul
          class="mt-8 max-w-3xl list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted"
        >
          <li>{{ $t('blocks.notes.number') }}</li>
          <li>{{ $t('blocks.notes.reprint') }}</li>
          <li>{{ $t('blocks.notes.extra') }}</li>
          <li>{{ $t('blocks.notes.dates') }}</li>
        </ul>
      </section>

      <section
        v-for="group in groups"
        :key="group.key"
        :aria-labelledby="`${group.key}-title`"
        class="pt-16"
      >
        <h2 :id="`${group.key}-title`" class="flex items-baseline gap-4">
          <span class="display text-2xl sm:text-3xl">{{
            $t(`blocks.${group.key}`)
          }}</span>
          <span class="font-mono text-xs text-muted">{{
            group.cards.length
          }}</span>
        </h2>
        <p class="mt-2 max-w-2xl text-sm text-muted">
          {{ $t(`blocks.${group.key}Hint`) }}
        </p>
        <ul
          class="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-6"
        >
          <li v-for="card in group.cards" :key="card.code">
            <RestrictionTile :card="card" />
            <p class="mt-1 font-mono text-[0.6875rem] text-muted">
              {{
                card.treatedAs === 'X'
                  ? $t('blocks.treatedAsX')
                  : $t('blocks.treatedAs', {
                      block: card.treatedAs,
                      date: untilOf(card.treatedAs),
                    })
              }}
            </p>
          </li>
        </ul>
      </section>

      <p class="mt-14 text-sm text-muted">
        {{ $t('banlist.source') }}
        <a
          :href="BLOCK_RULES_URL"
          class="link"
          target="_blank"
          rel="noopener noreferrer"
          >{{ $t('blocks.rulesLink') }}</a
        >
        ·
        <a
          :href="BLOCK_EXCEPTIONS_URL"
          class="link"
          target="_blank"
          rel="noopener noreferrer"
          >{{ $t('blocks.exceptionsLink') }}</a
        >
      </p>
    </template>
  </div>
</template>
