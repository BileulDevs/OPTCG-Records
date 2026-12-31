<script setup lang="ts">
import type { CharacterResponse } from '#shared/schemas/character'

const props = defineProps<{ character: CharacterResponse }>()

const { number, date } = useFormat()

const sinceKey = (releasedAt: string) => {
  const key = isUpcoming(releasedAt) ? 'arrives' : 'since'
  return `character.${key}${releasedAt.length > 7 ? '' : 'Month'}`
}

const lines = computed(() => titleLines(props.character.name))
const width = computed(() =>
  Math.max(...lines.value.map(({ text }) => titleWidth(text))),
)

const cardsLink = computed(() => ({
  path: '/cards',
  query: { character: props.character.name },
}))

const glow = computed(() => {
  const [first = 'var(--color-yolk)', second = first] = props.character.colors
    .toSorted((a, b) => b.cardCount - a.cardCount)
    .map(({ color }) => COLOR_VALUES[color])
  return {
    background: `radial-gradient(38% 52% at 74% 40%, color-mix(in srgb, ${first} 38%, transparent), transparent 70%), radial-gradient(34% 46% at 56% 62%, color-mix(in srgb, ${second} 26%, transparent), transparent 70%)`,
  }
})
</script>

<template>
  <header
    class="relative grid gap-x-12 gap-y-8 lg:grid-cols-2 lg:grid-rows-[1fr_auto]"
  >
    <div
      class="pointer-events-none absolute inset-x-[-15%] -top-32 -bottom-16 -z-10 opacity-60"
      :style="glow"
      aria-hidden="true"
    />

    <div class="@container min-w-0 lg:self-end">
      <p class="eyebrow flex flex-wrap items-center gap-x-3 gap-y-1">
        <span class="text-yolk">{{ $t('character.eyebrow') }}</span>
        <span v-if="character.firstReleasedAt">{{
          $t(sinceKey(character.firstReleasedAt), {
            date: date(character.firstReleasedAt),
          })
        }}</span>
      </p>
      <h1
        lang="en"
        class="display mt-4 text-[min(21cqi,calc(100cqi/var(--width)))] leading-[0.98] tracking-[-0.04em]"
        :style="{ '--width': width }"
      >
        <span
          v-for="(line, index) in lines"
          :key="line.text"
          class="block animate-rise whitespace-nowrap"
          :class="!line.isMain && 'outlined'"
          :style="{ animationDelay: `${index * 80}ms` }"
          >{{ line.text }}</span
        >
      </h1>
      <p v-if="character.otherNames.length" class="mt-3 text-muted">
        {{
          $t('character.otherNames', { names: character.otherNames.join(', ') })
        }}
      </p>
    </div>

    <CharacterFan
      v-if="character.highlights.length"
      :cards="character.highlights"
      class="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center"
    />

    <div class="min-w-0 space-y-6">
      <dl
        class="grid grid-cols-4 gap-x-2 border-y border-line py-5 sm:flex sm:gap-x-10"
      >
        <div
          v-for="[key, count] in characterStats(character)"
          :key="key"
          class="flex flex-col-reverse gap-1"
        >
          <dt class="eyebrow max-sm:tracking-wider">
            {{ $t(`character.stats.${key}`, count) }}
          </dt>
          <dd class="display text-2xl sm:text-4xl">
            <CountUp :value="count" />
          </dd>
        </div>
      </dl>
      <div>
        <div
          v-if="character.colors.length > 1"
          class="flex h-1.5 gap-0.5"
          aria-hidden="true"
        >
          <span
            v-for="{ color, cardCount } in character.colors"
            :key="color"
            class="rounded-full"
            :class="COLOR_CLASSES[color]"
            :style="{ flexGrow: cardCount }"
          />
        </div>
        <ul class="mt-4 flex flex-wrap gap-1.5" :aria-label="$t('card.colors')">
          <li v-for="{ color, cardCount } in character.colors" :key="color">
            <NuxtLink
              :to="{ ...cardsLink, query: { ...cardsLink.query, color } }"
              class="chip"
            >
              <span
                class="size-2 rounded-full ring-1 ring-white/15"
                :class="COLOR_CLASSES[color]"
                aria-hidden="true"
              />
              {{ $t(`colors.${color}`) }}
              <span class="font-mono text-[0.6875rem] text-faint">{{
                number(cardCount)
              }}</span>
            </NuxtLink>
          </li>
        </ul>
      </div>
      <NuxtLink :to="cardsLink" class="btn btn-ghost">
        {{ $t('character.filterCards') }} <span aria-hidden="true">→</span>
      </NuxtLink>
    </div>
  </header>
</template>

<style scoped>
/* The fill hides the inner half of the stroke, and the lines where the shapes of a letter overlap. */
.outlined {
  letter-spacing: 0.01em;
  color: var(--color-page);
  paint-order: stroke fill;
  -webkit-text-stroke: max(2px, 0.026em) var(--color-shell);
}
</style>
