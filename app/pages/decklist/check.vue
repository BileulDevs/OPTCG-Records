<script setup lang="ts">
// The deck lives in the address, as in the other views: ?deck=, ?name= and ?format=.
import { cleanName } from '#shared/deck-name'
import { standardSeason } from '#shared/block-rotation'
import type { SetResponse } from '#shared/schemas/card'
import type { CardListResponse } from '#shared/schemas/card-list'
import type {
  RestrictionResponse,
  RotationResponse,
} from '#shared/schemas/restrictions'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { date } = useFormat()

const today = new Date().toISOString().slice(0, 10)
const { blocks } = standardSeason(today)

const deck = computed(() => queryValue(route.query, 'deck'))
const name = computed(() =>
  cleanName(String([route.query.name].flat()[0] ?? '')),
)
const format = computed({
  get: () =>
    DECK_FORMATS.find((f) => f === queryValue(route.query, 'format')) ??
    'standard',
  set: (value: DeckFormat) =>
    router.replace({ query: { ...route.query, format: value } }),
})

const {
  data: loaded,
  error,
  status,
} = await useAsyncData(
  'deck-check',
  async () => {
    const copies = copiesByCode(parseDeck(deck.value))
    if (!copies.size) return null
    const [cards, banlist, rotation, sets] = await Promise.all([
      $fetch<CardListResponse>('/api/cards', {
        query: { id: [...copies.keys()].join(','), limit: copies.size },
      }),
      $fetch<RestrictionResponse[]>('/api/restrictions/banlist'),
      $fetch<RotationResponse>('/api/restrictions/blocks'),
      $fetch<SetResponse[]>('/api/sets'),
    ])
    return { copies, cards: cards.data, banlist, rotation, sets }
  },
  { watch: [deck] },
)

const result = computed(() => {
  if (!loaded.value) return null
  const { copies, cards, banlist, rotation, sets } = loaded.value
  const problems = checkDeck(copies, cards, {
    format: format.value,
    banlist,
    rotation,
    sets,
    today,
  })
  const leader = cards.find((c) => c.type === 'Leader') ?? null
  return {
    leader,
    total: deckTotal(copies, cards),
    lines: sortLines(
      cards
        .filter((c) => c !== leader)
        .map((card) => ({ card, count: copies.get(card.code) ?? 0 })),
    ),
    unknown: problems.filter((p) => p.kind === 'unknown').map((p) => p.code!),
    problems,
    byCode: Map.groupBy(
      problems.filter((p) => p.code),
      (p) => p.code!,
    ),
  }
})

function reasons(code: string): string[] {
  const cards = loaded.value?.cards ?? []
  return (result.value?.byCode.get(code) ?? []).map((problem) =>
    t(`deckCheck.problems.${problem.kind}`, {
      max: problem.max,
      block: cards.find((c) => c.code === code)?.block,
      name: cards.find((c) => c.code === problem.pairedWith)?.name,
      date: problem.from && date(problem.from),
    }),
  )
}

/** The problems of the whole deck, then those of its cards by reason. */
const summary = computed(() => {
  const problems = result.value?.problems ?? []
  const byKind = Map.groupBy(problems, (p) => p.kind)
  return [...byKind].map(([kind, list]) => ({
    kind,
    ofCards: Boolean(list[0]!.code),
    figure:
      kind === 'total'
        ? result.value!.total
        : new Set(list.flatMap((p) => p.code ?? [])).size,
  }))
})
const problemCount = computed(
  () =>
    (result.value?.byCode.size ?? 0) +
    summary.value.filter((s) => !s.ofCards).length,
)
const hovered = ref<DeckProblem['kind'] | null>(null)
const picked = ref<DeckProblem['kind'] | null>(null)
/** The reason whose cards stand out in the list. */
const shownReason = computed(() => {
  const kind = hovered.value ?? picked.value
  return summary.value.some((s) => s.kind === kind) ? kind : null
})
/** Red around a card with a problem; the others step back while a reason is shown. */
function cardClass(code: string) {
  const problems = result.value?.byCode.get(code) ?? []
  const isOut =
    shownReason.value && !problems.some((p) => p.kind === shownReason.value)
  return [
    'transition-opacity duration-300',
    problems.length ? 'border-danger outline outline-danger' : 'border-line',
    isOut && 'opacity-25',
  ]
}

/** The deck of the address as the simulator writes it, to be read and corrected. */
const asList = () =>
  [...copiesByCode(parseDeck(deck.value))]
    .map(([code, count]) => `${count}x${code}`)
    .join('\n')
const text = ref(asList())
const MIN_ROWS = 6
const isUnreadable = ref(deck.value !== '' && !text.value)
watch(deck, () => {
  text.value = asList()
  isUnreadable.value = false
})

const verdict = useTemplateRef('verdict')
/** On a phone the result is below the form. */
async function showVerdict() {
  await nextTick()
  verdict.value?.scrollIntoView({ block: 'nearest' })
}
watch(loaded, showVerdict)

function check() {
  const entries = parseDeck(text.value)
  isUnreadable.value = !entries.length
  if (!entries.length) return
  if (text.value === asList()) return showVerdict()
  return router.push({
    query: { deck: encodeDeck(entries), format: format.value },
  })
}

usePageSeo(() => ({
  title: t('deckCheck.title'),
  description: t('deckCheck.seo.description'),
}))
</script>

<template>
  <div class="shell pt-12 sm:pt-16">
    <PageHeader
      :eyebrow="$t('deck.eyebrow')"
      :title="name || $t('deckCheck.title')"
    >
      <template #lead>
        <p>{{ $t('deckCheck.lead') }}</p>
      </template>
    </PageHeader>
    <DeckTabs
      current="check"
      :query="{ deck: deck || undefined, name: name || undefined }"
    />

    <div
      class="grid grid-cols-1 gap-10 pt-10 lg:grid-cols-[22rem_minmax(0,1fr)] xl:gap-14"
    >
      <form class="space-y-6" @submit.prevent="check">
        <fieldset>
          <legend class="display text-lg">{{ $t('deckCheck.format') }}</legend>
          <div class="mt-3 grid gap-2">
            <label
              v-for="option in DECK_FORMATS"
              :key="option"
              class="cursor-pointer rounded-lg border border-line p-4 transition-colors hover:border-line-strong has-checked:border-yolk has-checked:bg-yolk/10 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-yolk"
            >
              <input
                v-model="format"
                type="radio"
                name="format"
                :value="option"
                class="sr-only"
              />
              <span class="font-medium">{{
                $t(`deckCheck.${option}.name`)
              }}</span>
              <span class="mt-1 block text-sm leading-relaxed text-muted">{{
                $t(`deckCheck.${option}.text`, {
                  from: blocks[0],
                  until: blocks.at(-1),
                })
              }}</span>
            </label>
          </div>
        </fieldset>
        <div>
          <label for="deck-list" class="display text-lg">{{
            $t('deckCheck.list')
          }}</label>
          <p id="deck-list-hint" class="mt-1 text-sm text-muted">
            {{ $t('deckCheck.hint') }}
          </p>
          <textarea
            id="deck-list"
            v-model="text"
            name="deck"
            :rows="Math.max(MIN_ROWS, text.split('\n').length)"
            maxlength="5000"
            spellcheck="false"
            autocomplete="off"
            placeholder="1xOP01-001&#10;4xOP01-016"
            aria-describedby="deck-list-hint"
            class="field mt-3 resize-none font-mono max-lg:max-h-80"
          />
          <p v-if="isUnreadable" role="alert" class="mt-2 text-sm text-danger">
            {{ $t('deckCheck.unreadable') }}
          </p>
        </div>
        <button
          type="submit"
          class="btn btn-primary w-full cursor-pointer rounded-lg"
          :disabled="status === 'pending'"
        >
          {{ $t('deckCheck.submit') }}
        </button>
        <p class="text-sm leading-relaxed text-muted">
          {{ $t('deckCheck.limited') }}
        </p>
      </form>

      <StatePanel v-if="error" tone="error" :title="$t('deck.loadError')">
        <p>{{ $t('common.retryLater') }}</p>
      </StatePanel>
      <StatePanel
        v-else-if="!result"
        :title="$t('deckCheck.waiting')"
        class="max-lg:hidden"
      />
      <div v-else class="min-w-0 space-y-2">
        <section
          ref="verdict"
          class="relative isolate scroll-mt-24 scroll-mb-[40vh] overflow-clip rounded-xl border border-line bg-raised"
        >
          <span
            class="absolute -top-40 -left-24 -z-10 size-96 rounded-full opacity-20 blur-3xl transition-colors duration-500"
            :class="summary.length ? 'bg-danger' : 'bg-op-green'"
            aria-hidden="true"
          />
          <div role="status" class="p-5 sm:p-6">
            <p class="eyebrow flex items-center gap-2.5">
              <span
                class="size-2 rounded-full ring-4 transition-colors duration-500"
                :class="
                  summary.length
                    ? 'bg-danger ring-danger/25'
                    : 'bg-op-green ring-op-green/25'
                "
                aria-hidden="true"
              />
              {{ $t('deckCheck.toFix', problemCount) }}
            </p>
            <h2
              :key="`${format}-${summary.length > 0}`"
              class="display mt-3 animate-rise text-2xl sm:text-4xl"
            >
              {{
                $t(summary.length ? 'deckCheck.notLegal' : 'deckCheck.legal', {
                  format: $t(`deckCheck.${format}.name`),
                })
              }}
            </h2>
            <p
              v-if="result.leader && hasUnreadRule(result.leader)"
              class="mt-3 text-sm text-yolk"
            >
              {{ $t('deckCheck.unreadRule') }}
            </p>
          </div>
          <ul
            v-if="summary.length"
            class="flex flex-wrap gap-px border-t border-line bg-line"
          >
            <li
              v-for="{ kind, ofCards, figure } in summary"
              :key="kind"
              class="flex min-w-32 flex-1 bg-raised"
            >
              <component
                :is="ofCards ? 'button' : 'p'"
                :type="ofCards ? 'button' : undefined"
                class="flex-1 px-4 py-3 text-left transition-colors"
                :class="[
                  ofCards && 'cursor-pointer hover:bg-danger/10',
                  shownReason === kind && 'bg-danger/10',
                ]"
                :aria-pressed="ofCards ? picked === kind : undefined"
                @pointerenter="
                  hovered =
                    ofCards && $event.pointerType === 'mouse' ? kind : null
                "
                @pointerleave="hovered = null"
                @click="ofCards && (picked = picked === kind ? null : kind)"
              >
                <span class="display block text-xl text-danger tabular-nums">{{
                  figure
                }}</span>
                <span class="mt-0.5 block text-xs text-muted">{{
                  $t(`deckCheck.reasons.${kind}`, { size: DECK_SIZE })
                }}</span>
              </component>
            </li>
          </ul>
        </section>

        <DeckLeader
          v-if="result.leader"
          :leader="result.leader"
          title-id="checked-leader"
          class="rounded-xl border bg-raised"
          :class="cardClass(result.leader.code)"
        >
          <p
            v-for="reason in reasons(result.leader.code)"
            :key="reason"
            class="mt-1 text-xs leading-relaxed text-danger"
          >
            {{ reason }}
          </p>
        </DeckLeader>

        <ul class="grid gap-2 xl:grid-cols-2" :aria-label="$t('deck.cards')">
          <DeckRow
            v-for="{ card, count } in result.lines"
            :key="card.code"
            :card="card"
            class="rounded-lg border"
            :class="cardClass(card.code)"
          >
            <NuxtLink :to="`/cards/${card.code}`" class="group min-w-0 flex-1">
              <span
                class="block truncate text-sm font-medium transition-colors group-hover:text-yolk"
                >{{ card.name }}</span
              >
              <span
                class="block truncate font-mono text-[0.6875rem] text-muted"
                >{{ card.code }}</span
              >
              <span
                v-for="reason in reasons(card.code)"
                :key="reason"
                class="block text-xs leading-relaxed text-danger"
                >{{ reason }}</span
              >
            </NuxtLink>
            <span class="font-mono text-sm tabular-nums">×{{ count }}</span>
          </DeckRow>
          <li
            v-for="code in result.unknown"
            :key="code"
            class="rounded-lg border bg-raised px-4 py-2"
            :class="cardClass(code)"
          >
            <span class="block font-mono text-sm">{{ code }}</span>
            <span class="block text-xs leading-relaxed text-danger">{{
              reasons(code)[0]
            }}</span>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>
