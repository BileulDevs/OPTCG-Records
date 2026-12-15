<script setup lang="ts">
import type { SetResponse } from '#shared/schemas/card'

// A set: its header, then its cards (index) or its products (products), as tabs when the
// set has products. The child page gets the set as a prop.
// The template keeps a root <div> even without a set: the page transition needs an
// element, not the comment a lone v-if leaves.

const route = useRoute()
const code = computed(() => String(route.params.code))
const { data: set, error } = await useFetch<SetResponse>(
  () => `/api/sets/${encodeURIComponent(code.value)}`,
)
const { t } = useI18n()
const { number, date } = useFormat()
useNotFoundError(error, t('error.setNotFound'))

const setName = useSetName()
const name = computed(() =>
  setName({ code: set.value?.code ?? null, name: set.value?.name ?? null }),
)

const releaseDate = computed(() =>
  set.value?.releasedAt ? date(set.value.releasedAt) : null,
)

const tabs = computed(() =>
  set.value
    ? [
        {
          to: `/sets/${set.value.code}`,
          label: t('set.tabCards'),
          count: set.value.releasedCount,
        },
        {
          to: `/sets/${set.value.code}/products`,
          label: t('set.tabProducts'),
          count: set.value.productCount,
        },
      ]
    : [],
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
            <span class="text-shell">{{ number(set.releasedCount) }}</span>
            {{ $t('set.cardsWithVariants') }}
            <template v-if="releaseDate">
              <br />
              <i18n-t keypath="set.releasedOn" scope="global">
                <template #date>
                  <span class="text-shell">{{ releaseDate }}</span>
                </template>
              </i18n-t>
            </template>
          </p>
          <NuxtLink
            :to="{
              path: '/cards',
              query: { set: set.code, includeReleased: 'true' },
            }"
            class="btn btn-ghost"
          >
            {{ $t('set.filterCards') }} <span aria-hidden="true">→</span>
          </NuxtLink>
        </div>
      </header>

      <nav
        v-if="set.productCount"
        :aria-label="$t('set.contentsLabel')"
        class="border-b border-line"
      >
        <ul class="flex gap-8 font-mono text-xs">
          <li v-for="tab in tabs" :key="tab.to">
            <!-- replace: switching tabs adds no history entry, so "back" leaves the set. -->
            <NuxtLink
              :to="tab.to"
              replace
              class="-mb-px flex items-center gap-2 border-b-2 border-transparent py-4 text-muted transition-colors hover:text-shell"
              exact-active-class="!border-yolk !text-shell"
            >
              {{ tab.label }}
              <span class="text-faint">{{ number(tab.count) }}</span>
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <NuxtPage :set="set" />
    </div>
  </div>
</template>
