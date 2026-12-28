<script setup lang="ts">
// Draws the deck as a picture, in the browser, to post it where a link shows too little.
import type { CardItem } from '#shared/schemas/card'

const props = defineProps<{
  title: string
  leader: CardItem | null
  lines: DeckLine[]
  total: number
}>()

const { t } = useI18n()
const site = useSiteUrl()
const dialog = useTemplateRef('dialog')
const src = ref('')
const isDrawing = ref(false)
const { copied: shown, show } = useCopy()

async function draw() {
  if (isDrawing.value) return
  isDrawing.value = true
  try {
    const { title, leader, lines, total } = props
    const count = t('common.cardCount', { count: total }, total)
    const picture = await drawDeck({
      title,
      total: count,
      site: new URL(site).host,
      leader,
      lines,
    })
    URL.revokeObjectURL(src.value)
    src.value = URL.createObjectURL(picture)
    dialog.value?.showModal()
  } catch {
    show('failed')
  } finally {
    isDrawing.value = false
  }
}
onBeforeUnmount(() => URL.revokeObjectURL(src.value))
</script>

<template>
  <button type="button" class="tool" :aria-busy="isDrawing" @click="draw">
    <DeckIcon name="picture" />
    <span aria-live="polite" :class="{ 'text-danger': shown === 'failed' }">{{
      $t(
        shown === 'failed'
          ? 'deck.picture.failed'
          : isDrawing
            ? 'deck.picture.drawing'
            : 'deck.picture.label',
      )
    }}</span>
  </button>
  <dialog
    ref="dialog"
    class="m-auto w-[min(60rem,calc(100vw-1.5rem))] rounded-2xl border border-line bg-raised p-0 text-shell transition-[opacity,scale] duration-200 backdrop:bg-black/75 starting:open:scale-95 starting:open:opacity-0"
    aria-labelledby="deck-picture-title"
    aria-describedby="deck-picture-hint"
    @click.self="dialog?.close()"
  >
    <div class="p-4 sm:p-6">
      <h2 id="deck-picture-title" class="display text-xl">
        {{ $t('deck.picture.label') }}
      </h2>
      <img
        v-if="src"
        :src="src"
        :alt="title"
        :width="PICTURE_SIZE.width"
        :height="PICTURE_SIZE.height"
        class="mt-4 h-auto w-full rounded-lg select-auto"
      />
      <div class="mt-4 flex flex-wrap items-center gap-x-6 gap-y-4">
        <p id="deck-picture-hint" class="grow basis-60 text-sm text-muted">
          {{ $t('deck.picture.hint') }}
        </p>
        <div class="flex gap-2 max-sm:w-full max-sm:*:grow">
          <button
            type="button"
            class="btn btn-ghost cursor-pointer"
            @click="dialog?.close()"
          >
            {{ $t('deck.close') }}
          </button>
          <a :href="src" :download="`${title}.jpg`" class="btn btn-primary">{{
            $t('deck.picture.download')
          }}</a>
        </div>
      </div>
    </div>
  </dialog>
</template>
