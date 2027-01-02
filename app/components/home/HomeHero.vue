<script setup lang="ts">
import type { SetResponse } from '#shared/schemas/card'

const props = defineProps<{
  sets: SetResponse[] | null | undefined
  latest: SetResponse | null
  cardCount: number | null
}>()

const playing = ref(true)
const { t } = useI18n()

// "…" when the API cannot be reached: the search still works.
const stats = computed(() => [
  { label: t('home.hero.stats.cards'), value: props.cardCount ?? '…' },
  { label: t('home.hero.stats.sets'), value: props.sets?.length ?? '…' },
  { label: t('home.hero.stats.latest'), value: props.latest?.code ?? '…' },
])

const setName = useSetName()
const tickerSets = computed(() =>
  (props.sets ?? [])
    .toSorted((a, b) => familyRank(a.code) - familyRank(b.code))
    .map((s) => ({
      code: s.code,
      title: setName(s).title ?? '',
    })),
)

const examples = computed(() => [
  { label: 'Shanks', to: { path: '/cards', query: { q: 'Shanks' } } },
  {
    label: t('home.hero.examples.purpleLeaders'),
    to: { path: '/cards', query: { type: 'Leader', color: 'Purple' } },
  },
  {
    label: t('home.hero.examples.secretRares'),
    to: { path: '/cards', query: { rarity: 'SEC' } },
  },
])
</script>

<template>
  <!-- Up under the menu: the space above the pages is the same on all of them, or the page left
       would jump during the transition. -->
  <section
    aria-labelledby="hero-title"
    class="relative isolate -mt-16 flex min-h-[max(40rem,100svh)] flex-col overflow-hidden"
  >
    <HomeHeroVideo v-model:playing="playing" />

    <div class="shell relative flex flex-1 flex-col pt-28 pb-10 sm:pt-32">
      <p
        class="eyebrow flex animate-fade items-center gap-3 text-shell/70 [animation-delay:100ms]"
      >
        <span class="h-px w-8 bg-yolk" aria-hidden="true" />
        {{ $t('home.hero.eyebrow') }}
      </p>

      <div
        class="mt-auto grid items-end gap-x-12 gap-y-10 pt-16 lg:grid-cols-12"
      >
        <div class="lg:col-span-7">
          <h1
            id="hero-title"
            class="display text-[clamp(2.75rem,7.4vw,8rem)] leading-[0.92] lg:w-[150%]"
          >
            <span class="block overflow-hidden pb-[0.06em]">
              <span class="block animate-rise [animation-delay:150ms]">
                {{ $t('home.hero.titleLine1') }}
              </span>
            </span>
            <span class="block overflow-hidden pb-[0.06em]">
              <span
                class="block animate-rise text-transparent [-webkit-text-stroke:1.5px_var(--color-shell)] [animation-delay:280ms]"
              >
                <!-- Set codes never break on their hyphen ("OP-" / "01"). -->
                <i18n-t keypath="home.hero.titleLine2" scope="global">
                  <template #first>
                    <span class="whitespace-nowrap">OP-01</span>
                  </template>
                  <template #latest>
                    <span class="whitespace-nowrap">{{
                      latest?.code ?? '…'
                    }}</span>
                  </template>
                </i18n-t>
              </span>
            </span>
          </h1>
          <p
            class="mt-8 max-w-xl animate-rise text-base leading-relaxed text-shell/80 [animation-delay:420ms] sm:text-lg"
          >
            {{ $t('home.hero.lead') }}
          </p>
          <div class="mt-8 max-w-2xl animate-rise [animation-delay:540ms]">
            <CardSearch large />
            <p class="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              <span>{{ $t('home.hero.try') }}</span>
              <NuxtLink
                v-for="example in examples"
                :key="example.label"
                :to="example.to"
                class="link text-shell/80"
              >
                {{ example.label }}
              </NuxtLink>
            </p>
          </div>
        </div>

        <dl
          class="grid animate-fade grid-cols-3 border-t border-white/15 [animation-delay:700ms] lg:col-span-4 lg:col-start-9 lg:grid-cols-1"
        >
          <div
            v-for="stat in stats"
            :key="stat.label"
            class="flex flex-col gap-1 border-white/15 py-4 pr-3 lg:flex-row lg:items-baseline lg:justify-between lg:border-b lg:pr-0"
          >
            <dt class="eyebrow text-shell/60">{{ stat.label }}</dt>
            <dd class="display text-xl sm:text-2xl lg:text-3xl">
              <CountUp
                v-if="typeof stat.value === 'number'"
                :value="stat.value"
              />
              <template v-else>{{ stat.value }}</template>
            </dd>
          </div>
        </dl>
      </div>
    </div>

    <div class="relative flex items-center border-t border-white/10 bg-page/40">
      <div class="min-w-0 flex-1 overflow-hidden" aria-hidden="true">
        <div
          class="flex w-max animate-marquee gap-10 py-3.5 font-mono text-[0.6875rem] tracking-[0.14em] whitespace-nowrap text-shell/50 uppercase"
        >
          <template v-for="copy in 2" :key="copy">
            <span v-for="set in tickerSets" :key="`${copy}-${set.code}`">
              <span class="text-yolk/80">{{ set.code }}</span>
              {{ set.title }}
            </span>
          </template>
        </div>
      </div>
      <button
        type="button"
        class="flex shrink-0 items-center gap-2 border-l border-white/10 px-4 py-3.5 font-mono text-[0.6875rem] tracking-[0.14em] text-shell/70 uppercase transition-colors hover:text-yolk"
        :aria-pressed="!playing"
        @click="playing = !playing"
      >
        <svg viewBox="0 0 12 12" class="size-3 fill-current" aria-hidden="true">
          <template v-if="playing">
            <rect x="2" y="1.5" width="2.6" height="9" />
            <rect x="7.4" y="1.5" width="2.6" height="9" />
          </template>
          <path v-else d="M3 1.5v9l7.5-4.5z" />
        </svg>
        {{ playing ? $t('home.hero.pause') : $t('home.hero.play') }}
        <span class="sr-only">{{ $t('home.hero.video') }}</span>
      </button>
    </div>
  </section>
</template>
