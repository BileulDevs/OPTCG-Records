<script setup lang="ts">
import type { EventResponse } from '#shared/schemas/card'
import type { CardListResponse } from '#shared/schemas/card-list'
import type { ApiErrorBody } from '#shared/schemas/error'
import type { FetchError } from 'ofetch'

// An event (a championship season): its header over its poster, then its cards, as a set page.
// The template keeps a root <div> even without an event: the page transition needs an
// element, not the comment a lone v-if leaves.

const route = useRoute()
const code = computed(() => String(route.params.code))
const page = computed(() => queryValue(route.query, 'page') || '1')
// The pack shown, for an event with packs (?pack=Tournament Pack Vol.1); all when none.
const pack = computed(() => queryValue(route.query, 'pack'))
const path = computed(() => `/api/events/${encodeURIComponent(code.value)}`)

const [{ data: found, error }, { data: cards, error: cardsError, status }] =
  await Promise.all([
    useFetch<EventResponse>(path),
    useFetch<CardListResponse, FetchError<ApiErrorBody>>(
      () => `${path.value}/cards`,
      {
        query: computed(() => ({
          page: page.value,
          ...(pack.value && { pack: pack.value }),
        })),
      },
    ),
  ])
const { t } = useI18n()
const { number, date } = useFormat()
/**
 * What the header shows: the tab open (a season, an anniversary) with its own visual, dates,
 * state and count when it has them, else the whole event.
 */
const shown = computed(() => {
  const event = found.value
  const tab = event?.packs.find((p) => p.name === pack.value)
  if (!event || !tab) return event
  const dated = Boolean(tab.startDate && tab.endDate)
  return {
    ...event,
    cardCount: tab.cardCount,
    image: tab.image ?? event.image,
    startDate: dated ? tab.startDate : event.startDate,
    endDate: dated ? tab.endDate : event.endDate,
    state: dated ? tab.state : event.state,
  }
})
useNotFoundError(error, t('error.eventNotFound'))

/** Badge of each state: ongoing stands out in yellow, upcoming in blue, ended in red. */
const STATE_CLASSES = {
  ongoing: 'border-yolk/40 bg-yolk/10 text-yolk',
  upcoming: 'border-op-blue/40 bg-op-blue/10 text-op-blue',
  ended: 'border-op-red/40 bg-op-red/10 text-op-red',
} as const

const name = computed(() => splitSetName(found.value?.name ?? null))
// Shown as years and season ("2025-2026", "Season 1") or by its name, not as its code.
const label = computed(() =>
  eventLabel(code.value, found.value?.name ?? code.value),
)
const kind = computed(() =>
  label.value.championship ? name.value.kind : t('event.tournament'),
)
const season = computed(() =>
  label.value.season ? t('event.season', { n: label.value.season }) : null,
)
const fullLabel = computed(() =>
  [label.value.title, season.value].filter(Boolean).join(' · '),
)

const packList = useTemplateRef<HTMLElement>('packTabs')
const tabs = useDragScroll(packList)
const { grabbing, free, canPrev, canNext } = tabs
const arrows = computed(() => [
  {
    direction: -1 as const,
    icon: '←',
    label: t('event.previousPacks'),
    enabled: canPrev.value,
  },
  {
    direction: 1 as const,
    icon: '→',
    label: t('event.nextPacks'),
    enabled: canNext.value,
  },
])
// Opened on a pack far down the list (a shared link): its tab is scrolled into view.
onMounted(() => {
  const list = packList.value
  const active = list?.querySelector<HTMLElement>('[aria-current="page"]')
  if (list && active) list.scrollLeft = active.offsetLeft - list.offsetLeft
})

// Named in full ("Championship 2025-2026") where the header is not there to explain it.
const pageName = computed(() =>
  label.value.championship
    ? [kind.value, fullLabel.value].filter(Boolean).join(' ')
    : fullLabel.value,
)

usePageSeo(() => ({
  title: pageName.value,
  description: t('event.seo.description', {
    count: found.value?.cardCount ?? 0,
    name: found.value?.name ?? code.value,
  }),
}))
</script>

<template>
  <div>
    <div v-if="found" class="shell pt-8 sm:pt-12">
      <div class="flex items-center gap-4">
        <BackLink />
        <BreadcrumbTrail
          :items="[{ label: $t('nav.sets'), to: '/sets' }, { label: pageName }]"
        />
      </div>

      <header
        class="relative isolate mt-8 grid gap-8 overflow-hidden border-b border-line pb-10 lg:grid-cols-12 lg:items-end"
      >
        <!-- The official poster, faded behind the title. -->
        <img
          v-if="shown?.image"
          :key="shown.image"
          :src="shown.image"
          alt=""
          width="600"
          height="364"
          class="pointer-events-none absolute inset-y-0 right-0 -z-10 h-full w-auto max-w-[60%] object-cover opacity-25 [mask-image:linear-gradient(to_left,black,transparent)]"
        />
        <div class="relative lg:col-span-8">
          <p class="eyebrow flex flex-wrap items-center gap-x-3 gap-y-2">
            <span v-if="kind" class="text-yolk">{{ kind }}</span>
            <!-- Computed by the API from the dates: an ongoing event stands out. -->
            <span
              v-if="shown?.state"
              class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5"
              :class="STATE_CLASSES[shown.state]"
            >
              <span
                v-if="shown.state === 'ongoing'"
                class="size-1.5 rounded-full bg-yolk motion-safe:animate-pulse"
                aria-hidden="true"
              />
              {{ $t(`event.state.${shown.state}`) }}
            </span>
          </p>
          <h1
            class="display mt-4 text-[clamp(2.25rem,5vw,4.5rem)] leading-[0.98]"
          >
            {{ label.title }}
          </h1>
          <p v-if="season" class="display mt-2 text-2xl text-muted sm:text-3xl">
            {{ season }}
          </p>
        </div>
        <div
          class="relative flex flex-wrap items-center gap-x-6 gap-y-4 lg:col-span-4 lg:justify-self-end"
        >
          <p class="font-mono text-sm text-muted">
            <span class="text-shell">{{ number(shown!.cardCount) }}</span>
            {{ $t('set.cardsWithVariants') }}
            <template v-if="shown?.startDate && shown.endDate">
              <br />
              <i18n-t keypath="event.dates" scope="global">
                <template #start>
                  <span class="text-shell">{{ date(shown.startDate) }}</span>
                </template>
                <template #end>
                  <span class="text-shell">{{ date(shown.endDate) }}</span>
                </template>
              </i18n-t>
            </template>
            <template v-if="found.location">
              <br />
              <span class="text-shell">{{ found.location }}</span>
            </template>
          </p>
          <NuxtLink
            :to="{ path: '/cards', query: { event: found.code } }"
            class="btn btn-ghost"
          >
            {{ $t('set.filterCards') }} <span aria-hidden="true">→</span>
          </NuxtLink>
        </div>
      </header>

      <!-- An event with packs (the store prizes): one tab per pack, all of them first. -->
      <!-- Grabbed and flung with the mouse, swiped on touch, stepped with the arrows. -->
      <nav
        v-if="found.packs.length"
        :aria-label="$t('event.packsLabel')"
        class="flex items-center gap-3 border-b border-line"
      >
        <button
          v-for="arrow in arrows"
          :key="arrow.direction"
          type="button"
          class="hidden size-8 shrink-0 items-center justify-center rounded-full border border-line-strong text-xs transition-[border-color,background-color,color,opacity] hover:border-yolk hover:bg-yolk hover:text-on-yolk disabled:pointer-events-none disabled:opacity-30 sm:flex"
          :class="arrow.direction === 1 && 'order-last'"
          :disabled="!arrow.enabled"
          :aria-label="arrow.label"
          aria-controls="event-packs"
          @click="tabs.step(arrow.direction)"
        >
          <span aria-hidden="true">{{ arrow.icon }}</span>
        </button>
        <ul
          id="event-packs"
          ref="packTabs"
          class="flex min-w-0 flex-1 gap-8 overflow-x-auto overflow-y-hidden font-mono text-xs whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          :class="[
            grabbing ? 'cursor-grabbing select-none' : 'cursor-grab',
            { 'snap-x snap-mandatory': !free },
          ]"
          v-on="tabs.listeners"
          @click.capture="tabs.onClickCapture"
        >
          <li
            v-for="tab in [
              {
                name: null,
                label: $t('event.allPacks'),
                count: found.cardCount,
              },
              ...found.packs.map((p) => ({
                ...p,
                label: p.name,
                count: p.cardCount,
              })),
            ]"
            :key="tab.name ?? ''"
            class="shrink-0 snap-start"
          >
            <NuxtLink
              :to="{ query: tab.name ? { pack: tab.name } : {} }"
              class="flex items-center gap-2 border-b-2 py-4 transition-colors hover:text-shell"
              :class="
                (pack || null) === tab.name
                  ? 'border-yolk text-shell'
                  : 'border-transparent text-muted'
              "
              :aria-current="(pack || null) === tab.name ? 'page' : undefined"
            >
              {{ tab.label }}
              <span class="text-faint">{{ number(tab.count) }}</span>
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <CardResults
        :list="cards"
        :pending="status === 'pending'"
        :error="cardsError"
        class="pt-10"
      />
    </div>
  </div>
</template>
