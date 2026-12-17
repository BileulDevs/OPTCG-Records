<script setup lang="ts">
// A card up close, with every print of it to put in the deck.
import type { CardItem, CardResponse } from '#shared/schemas/card'

const props = defineProps<{
  card: CardItem
  /** Copies in the deck, by print id. */
  prints: Map<string, number>
  canEdit: boolean
  canAdd: (card: CardItem) => boolean
}>()
const emit = defineEmits<{
  close: []
  add: [card: CardItem]
  remove: [card: CardItem]
}>()

const dialog = useTemplateRef('dialog')
onMounted(() => dialog.value?.showModal())

const { data, error } = useFetch<CardResponse>(
  `/api/cards/${props.card.code}`,
  { key: `deck-card-${props.card.code}`, server: false },
)
const choices = computed<CardItem[]>(() => {
  if (!data.value) return [props.card]
  const { variants: _v, prints, ...base } = data.value
  return prints.map(({ imageLanguages: _l, ...print }) => ({
    ...base,
    ...print,
  }))
})
const shownId = ref(props.card.id)
const shown = computed(
  () => choices.value.find((c) => c.id === shownId.value) ?? props.card,
)
const isLeader = computed(() => props.card.type === 'Leader')
</script>

<template>
  <dialog
    ref="dialog"
    class="m-auto max-h-[92dvh] w-[min(56rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-line bg-raised p-0 text-shell backdrop:bg-black/75"
    aria-labelledby="deck-card-title"
    @close="emit('close')"
    @click.self="dialog?.close()"
  >
    <div class="grid gap-6 p-5 sm:grid-cols-[2fr_3fr] sm:gap-8 sm:p-7">
      <CardImage
        :key="shown.id"
        :src="cardImageUrl(shown)"
        :alt="`${shown.name} (${shown.id})`"
        eager
        class="mx-auto max-w-60 sm:max-w-none"
      />
      <div class="min-w-0">
        <div class="flex items-start justify-between gap-4">
          <div class="min-w-0">
            <p class="flex items-center gap-2 font-mono text-xs text-muted">
              <ColorDots :colors="shown.colors" />{{ shown.id }} ·
              {{ rarityLabel(shown) }}
            </p>
            <h2 id="deck-card-title" class="display mt-1 text-2xl break-words">
              {{ shown.name }}
            </h2>
          </div>
          <button
            type="button"
            class="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-line-strong text-lg leading-none transition-colors hover:border-shell"
            :aria-label="$t('deck.close')"
            @click="dialog?.close()"
          >
            ×
          </button>
        </div>
        <NuxtLink
          :to="{
            path: `/cards/${shown.code}`,
            query: shown.artVariant ? { variant: shown.artVariant } : {},
          }"
          class="link mt-3 inline-block text-sm text-muted"
        >
          {{ $t('deck.cardPage') }}
        </NuxtLink>

        <h3 class="eyebrow mt-6">
          {{
            $t('common.versionCount', { count: choices.length }, choices.length)
          }}
        </h3>
        <p v-if="error" role="alert" class="mt-3 text-sm text-danger">
          {{ $t('deck.loadError') }}
        </p>
        <ul class="mt-3 grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4">
          <li v-for="print in choices" :key="print.id">
            <button
              type="button"
              class="card-corners block w-full cursor-pointer overflow-hidden ring-2 transition-shadow"
              :class="
                print.id === shown.id
                  ? 'ring-yolk'
                  : 'ring-transparent hover:ring-line-strong'
              "
              :aria-pressed="print.id === shown.id"
              @click="shownId = print.id"
            >
              <span class="sr-only"
                >{{ print.id }} · {{ rarityLabel(print) }}</span
              >
              <CardImage :src="cardImageUrl(print)" alt="" />
            </button>
            <p v-if="canEdit" class="mt-2 text-center">
              <button
                v-if="isLeader"
                type="button"
                class="chip"
                :class="prints.has(print.id) && 'border-yolk text-yolk'"
                :aria-pressed="prints.has(print.id)"
                @click="emit('add', print)"
              >
                {{ $t(prints.has(print.id) ? 'deck.chosen' : 'deck.choose') }}
              </button>
              <DeckStepper
                v-else
                :count="prints.get(print.id) ?? 0"
                :name="print.id"
                :can-add="canAdd(print)"
                @add="emit('add', print)"
                @remove="emit('remove', print)"
              />
            </p>
            <p
              v-else-if="!isLeader && prints.has(print.id)"
              class="mt-1 text-center font-mono text-xs text-yolk"
            >
              ×{{ prints.get(print.id) }}
            </p>
          </li>
        </ul>
      </div>
    </div>
  </dialog>
</template>
