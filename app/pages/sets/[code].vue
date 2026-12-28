<script setup lang="ts">
import type { SetResponse } from '#shared/schemas/card'

// The template keeps a root <div> even without a set: the page transition needs an
// element, not the comment a lone v-if leaves.

const route = useRoute()
const code = computed(() => String(route.params.code))
const all = computed(() => queryValue(route.query, 'all') === 'true')
const { data: set, error } = await useFetch<SetResponse>(
  () => `/api/sets/${encodeURIComponent(code.value)}`,
)
const { t } = useI18n()
const { number, date } = useFormat()
useNotFoundError(error, t('error.setNotFound'))

const count = computed(() =>
  all.value ? set.value?.allCount : set.value?.releasedCount,
)

const setName = useSetName()
const name = computed(() =>
  setName({ code: set.value?.code ?? null, name: set.value?.name ?? null }),
)
</script>

<template>
  <div>
    <div v-if="set" class="shell pt-8 sm:pt-12">
      <div class="flex items-center gap-4">
        <BackLink />
        <BreadcrumbTrail
          :items="[{ label: $t('nav.sets'), to: '/sets' }, { label: set.code }]"
        />
      </div>

      <header
        class="relative mt-8 grid gap-8 overflow-hidden border-b border-line pb-10 lg:grid-cols-12 lg:items-end"
      >
        <p
          class="display pointer-events-none absolute -top-4 right-0 text-[clamp(5rem,18vw,15rem)] leading-none text-transparent opacity-40 [-webkit-text-stroke:1px_var(--color-line-strong)] select-none"
          aria-hidden="true"
        >
          {{ set.code }}
        </p>
        <div class="relative lg:col-span-8">
          <p class="eyebrow">
            <span class="text-yolk">{{ set.code }}</span>
            <template v-if="name.kind"> · {{ name.kind }}</template>
          </p>
          <h1
            class="display mt-4 text-[clamp(2.25rem,5vw,4.5rem)] leading-[0.98]"
          >
            {{ name.title ?? set.code }}
          </h1>
        </div>
        <div
          class="relative flex flex-wrap items-center gap-x-6 gap-y-4 lg:col-span-4 lg:justify-self-end"
        >
          <p class="font-mono text-sm text-muted">
            <template v-if="count">
              <span class="text-shell">{{ number(count) }}</span>
              {{
                set.releasedAt && isUpcoming(set.releasedAt)
                  ? $t('set.cardsRevealed')
                  : $t('set.cardsWithVariants')
              }}
              <br />
            </template>
            <template v-if="set.releasedAt">
              <i18n-t :keypath="releaseKey(set.releasedAt)" scope="global">
                <template #date>
                  <span class="text-shell">{{ date(set.releasedAt) }}</span>
                </template>
              </i18n-t>
            </template>
          </p>
          <div class="flex flex-col items-start gap-3">
            <NuxtLink
              v-if="set.releasedCount"
              :to="{
                path: '/cards',
                query: { set: set.code, includeReleased: 'true' },
              }"
              class="btn btn-ghost"
            >
              {{ $t('set.filterCards') }} <span aria-hidden="true">→</span>
            </NuxtLink>
            <label v-if="set.allCount > set.releasedCount" class="chip">
              <input
                type="checkbox"
                class="sr-only"
                :checked="all"
                @change="
                  navigateTo(
                    { query: all ? {} : { all: 'true' } },
                    { replace: true },
                  )
                "
              />
              {{ $t('set.showAll') }}
              <span class="font-mono tabular-nums"
                >+{{ number(set.allCount - set.releasedCount) }}</span
              >
            </label>
          </div>
        </div>
      </header>

      <NuxtPage :set="set" />
    </div>
  </div>
</template>
