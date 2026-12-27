<script setup lang="ts">
// Takes the deck of the clipboard, and asks before it replaces the one being edited.
const props = defineProps<{ entries: DeckEntry[] }>()
const emit = defineEmits<{ paste: [deck: DeckEntry[]] }>()

const dialog = useTemplateRef('dialog')
/** The deck waiting for an answer; null when the browser refused to read the clipboard. */
const asked = shallowRef<DeckEntry[] | null>(null)
const { copied: shown, show } = useCopy()

function ask(deck: DeckEntry[] | null) {
  asked.value = deck
  dialog.value?.showModal()
}
/** The simulator knows no alternate art: its list is still this deck when only they differ. */
function isCurrent(deck: DeckEntry[]) {
  const codes = [...copiesByCode(props.entries)]
  return [props.entries, codes.map(([id, count]) => ({ id, count }))].some(
    (entries) => encodeDeck(entries) === encodeDeck(deck),
  )
}
async function paste() {
  let text: string
  try {
    text = await navigator.clipboard.readText()
  } catch {
    return ask(null)
  }
  const deck = parseDeck(text)
  if (!deck.length) return show('none')
  if (isCurrent(deck)) return show('done')
  if (props.entries.length) return ask(deck)
  put(deck)
}
function put(deck: DeckEntry[]) {
  dialog.value?.close()
  emit('paste', deck)
  show('done')
}
</script>

<template>
  <button
    type="button"
    class="tool"
    :class="{ 'tool-main': !entries.length }"
    @click="paste"
  >
    <DeckIcon :name="shown === 'done' ? 'check' : 'paste'" />
    <span aria-live="polite" :class="{ 'text-danger': shown === 'none' }">{{
      $t(
        shown === 'done'
          ? 'deck.paste.done'
          : shown === 'none'
            ? 'deck.paste.none'
            : 'deck.paste.label',
      )
    }}</span>
  </button>
  <dialog
    ref="dialog"
    class="m-auto w-[min(26rem,calc(100vw-1.5rem))] rounded-2xl border border-line bg-raised p-0 text-shell transition-[opacity,scale] duration-200 backdrop:bg-black/75 starting:open:scale-95 starting:open:opacity-0"
    aria-labelledby="deck-paste-title"
    aria-describedby="deck-paste-text"
    @click.self="dialog?.close()"
  >
    <div class="p-6">
      <h2 id="deck-paste-title" class="display text-xl">
        {{ $t(asked ? 'deck.paste.replace' : 'deck.paste.refused') }}
      </h2>
      <p id="deck-paste-text" class="mt-2 text-sm text-muted">
        {{ $t(asked ? 'deck.paste.replaceHint' : 'deck.paste.refusedHint') }}
      </p>
      <div class="mt-6 flex flex-wrap justify-end gap-2 max-sm:*:grow">
        <button
          type="button"
          class="btn btn-ghost cursor-pointer"
          @click="dialog?.close()"
        >
          {{ $t('deck.clearNo') }}
        </button>
        <button
          v-if="asked"
          type="button"
          class="btn btn-primary cursor-pointer"
          @click="put(asked)"
        >
          {{ $t('deck.paste.replaceYes') }}
        </button>
        <NuxtLink
          v-else
          :to="{ path: '/decklist/check', query: $route.query }"
          class="btn btn-primary"
        >
          {{ $t('deck.paste.byHand') }}
        </NuxtLink>
      </div>
    </div>
  </dialog>
</template>
