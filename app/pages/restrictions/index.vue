<script setup lang="ts">
import type { RestrictionResponse } from '#shared/schemas/restrictions'

const { data: restrictions, error } = await useFetch<RestrictionResponse[]>(
  '/api/restrictions/banlist',
)

const inForce = computed(() =>
  (restrictions.value ?? []).filter((r) => !r.liftedAt),
)
const banned = computed(() => inForce.value.filter((r) => r.kind === 'BANNED'))
const restricted = computed(() =>
  inForce.value.filter((r) => r.kind === 'RESTRICTED'),
)
const pairs = computed(() => inForce.value.filter((r) => r.kind === 'PAIR'))
const lifted = computed(() =>
  (restrictions.value ?? [])
    .filter((r) => r.liftedAt)
    .toSorted((a, b) => b.liftedAt!.localeCompare(a.liftedAt!)),
)
/** Date of the latest notice in force: when the list last changed. */
const updatedAt = computed(() => inForce.value[0]?.effectiveFrom ?? null)

const { t } = useI18n()
const { date: formatDate } = useFormat()

usePageSeo(() => ({
  title: t('banlist.title'),
  description: t('banlist.seo.description'),
}))
</script>

<template>
  <div class="shell pt-12 sm:pt-16">
    <PageHeader :eyebrow="$t('banlist.eyebrow')" :title="$t('banlist.title')">
      <template #lead>
        <p>{{ $t('banlist.lead') }}</p>
      </template>
      <template v-if="updatedAt" #aside>
        <i18n-t
          keypath="banlist.inForceSince"
          tag="p"
          scope="global"
          class="font-mono text-xs text-muted"
        >
          <template #date>
            <span class="text-shell">{{ formatDate(updatedAt) }}</span>
          </template>
        </i18n-t>
      </template>
    </PageHeader>
    <RestrictionTabs />

    <StatePanel
      v-if="error"
      tone="error"
      :title="$t('banlist.loadError')"
      class="mt-10"
    >
      <p>{{ $t('common.retryLater') }}</p>
    </StatePanel>

    <template v-else>
      <section aria-labelledby="banned-title" class="pt-14">
        <h2 id="banned-title" class="flex items-baseline gap-4">
          <span class="display text-2xl sm:text-3xl">{{
            $t('banlist.banned')
          }}</span>
          <span class="font-mono text-xs text-muted">{{ banned.length }}</span>
        </h2>
        <p class="mt-2 max-w-2xl text-sm text-muted">
          {{ $t('banlist.bannedHint') }}
        </p>
        <ul
          class="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-6"
        >
          <li v-for="entry in banned" :key="entry.cards[0]!.code">
            <RestrictionTile :card="entry.cards[0]!" />
            <p class="mt-1 font-mono text-[0.6875rem] text-faint">
              {{
                $t('banlist.since', { date: formatDate(entry.effectiveFrom) })
              }}
            </p>
          </li>
        </ul>
      </section>

      <section
        v-if="restricted.length"
        aria-labelledby="restricted-title"
        class="pt-16"
      >
        <h2 id="restricted-title" class="flex items-baseline gap-4">
          <span class="display text-2xl sm:text-3xl">{{
            $t('banlist.restricted')
          }}</span>
          <span class="font-mono text-xs text-muted">{{
            restricted.length
          }}</span>
        </h2>
        <ul
          class="mt-8 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-6"
        >
          <li v-for="entry in restricted" :key="entry.cards[0]!.code">
            <RestrictionTile :card="entry.cards[0]!" />
            <p class="mt-1 font-mono text-[0.6875rem] text-faint">
              {{
                $t(
                  'banlist.maxCopies',
                  { count: entry.maxCopies },
                  entry.maxCopies ?? 0,
                )
              }}
              ·
              {{
                $t('banlist.since', { date: formatDate(entry.effectiveFrom) })
              }}
            </p>
          </li>
        </ul>
      </section>

      <section aria-labelledby="pairs-title" class="pt-16">
        <h2 id="pairs-title" class="flex items-baseline gap-4">
          <span class="display text-2xl sm:text-3xl">{{
            $t('banlist.pairs')
          }}</span>
          <span class="font-mono text-xs text-muted">{{ pairs.length }}</span>
        </h2>
        <p class="mt-2 max-w-2xl text-sm text-muted">
          {{ $t('banlist.pairsHint') }}
        </p>
        <ul class="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          <li
            v-for="entry in pairs"
            :key="entry.cards.map((c) => c.code).join('+')"
            class="border border-line p-5"
          >
            <div class="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
              <RestrictionTile :card="entry.cards[0]!" />
              <span
                class="display -mt-12 self-center text-2xl text-yolk"
                :aria-label="$t('banlist.and')"
                >×</span
              >
              <RestrictionTile :card="entry.cards[1]!" />
            </div>
            <p class="mt-4 font-mono text-[0.6875rem] text-faint">
              {{
                $t('banlist.since', { date: formatDate(entry.effectiveFrom) })
              }}
            </p>
          </li>
        </ul>
      </section>

      <section
        v-if="lifted.length"
        aria-labelledby="history-title"
        class="pt-16"
      >
        <h2 id="history-title" class="flex items-baseline gap-4">
          <span class="display text-2xl sm:text-3xl">{{
            $t('banlist.history')
          }}</span>
          <span class="font-mono text-xs text-muted">{{ lifted.length }}</span>
        </h2>
        <p class="mt-2 max-w-2xl text-sm text-muted">
          {{ $t('banlist.historyHint') }}
        </p>
        <div class="mt-8 overflow-x-auto">
          <table class="w-full min-w-[32rem] text-left text-sm">
            <thead class="eyebrow text-faint">
              <tr class="border-b border-line">
                <th scope="col" class="py-3 pr-4 font-normal">
                  {{ $t('banlist.table.card') }}
                </th>
                <th scope="col" class="py-3 pr-4 font-normal">
                  {{ $t('banlist.table.restriction') }}
                </th>
                <th scope="col" class="py-3 pr-4 font-normal">
                  {{ $t('banlist.table.from') }}
                </th>
                <th scope="col" class="py-3 font-normal">
                  {{ $t('banlist.table.to') }}
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              <tr
                v-for="entry in lifted"
                :key="entry.cards.map((c) => c.code).join('+')"
              >
                <td class="py-3 pr-4">
                  <span v-for="(card, index) in entry.cards" :key="card.code">
                    <template v-if="index"> × </template>
                    <NuxtLink :to="`/cards/${card.code}`" class="link">{{
                      card.name ?? card.code
                    }}</NuxtLink>
                    <span class="ml-2 font-mono text-[0.6875rem] text-muted">{{
                      card.code
                    }}</span>
                  </span>
                </td>
                <td class="py-3 pr-4 text-muted">
                  {{ $t(`banlist.kind.${entry.kind}`) }}
                </td>
                <td class="py-3 pr-4 font-mono text-xs text-muted tabular-nums">
                  {{ formatDate(entry.effectiveFrom) }}
                </td>
                <td class="py-3 font-mono text-xs text-muted tabular-nums">
                  {{ formatDate(entry.liftedAt!) }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <p class="mt-14 text-sm text-muted">
        {{ $t('banlist.source') }}
        <a
          href="https://en.onepiece-cardgame.com/rules/restriction/"
          class="link"
          target="_blank"
          rel="noopener noreferrer"
          >{{ $t('banlist.sourceLink') }}</a
        >
      </p>
    </template>
  </div>
</template>
