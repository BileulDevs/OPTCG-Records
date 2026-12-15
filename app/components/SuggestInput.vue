<script setup lang="ts">
/**
 * A text field that suggests known values as you type, styled like the site's other fields
 * (a native datalist cannot be). ARIA combobox pattern: arrows move through the list,
 * Enter picks, Escape closes; the typed part of each suggestion is highlighted.
 * "pick" fires with the value chosen; with freeText, Enter on no suggestion picks the text.
 */
const props = withDefaults(
  defineProps<{
    id: string
    options: string[]
    /** Values already chosen, left out of the suggestions. */
    exclude?: string[]
    name?: string
    placeholder?: string
    maxlength?: number
    freeText?: boolean
    /** The text shown and matched for a value, when it is not the value itself. */
    label?: (value: string) => string
  }>(),
  {
    exclude: () => [],
    name: undefined,
    placeholder: '',
    maxlength: 100,
    label: (value: string) => value,
  },
)
const emit = defineEmits<{ pick: [value: string] }>()
const model = defineModel<string>({ default: '' })

/** Suggestions shown at once; the list scrolls past that. */
const MAX_SHOWN = 50

const open = ref(false)
const active = ref(-1)
const list = useTemplateRef('list')

/** Matching values by their label, those starting with the text first, then alphabetical. */
const matches = computed(() => {
  const wanted = model.value.trim().toLowerCase()
  if (!wanted) return []
  const excluded = new Set(props.exclude.map((v) => v.toLowerCase()))
  const found = props.options
    .filter((value) => !excluded.has(value.toLowerCase()))
    .map((value) => ({ value, lower: props.label(value).toLowerCase() }))
    .filter(({ lower }) => lower.includes(wanted))
    .sort((a, b) => a.lower.localeCompare(b.lower))
  const starts = found.filter((o) => o.lower.startsWith(wanted))
  const inside = found.filter((o) => !o.lower.startsWith(wanted))
  return [...starts, ...inside].slice(0, MAX_SHOWN).map((o) => o.value)
})
const expanded = computed(() => open.value && matches.value.length > 0)

// The filters scroll in their own column: once open, the list is brought fully into view
// instead of being cut at the bottom of the column.
watch(expanded, async (isOpen) => {
  if (!isOpen) return
  await nextTick()
  list.value?.scrollIntoView({ block: 'nearest' })
})

/** A suggestion cut around the typed text, so the match can be highlighted. */
function parts(value: string): { text: string; match: boolean }[] {
  const option = props.label(value)
  const wanted = model.value.trim()
  const at = option.toLowerCase().indexOf(wanted.toLowerCase())
  if (!wanted || at < 0) return [{ text: option, match: false }]
  return [
    { text: option.slice(0, at), match: false },
    { text: option.slice(at, at + wanted.length), match: true },
    { text: option.slice(at + wanted.length), match: false },
  ].filter((part) => part.text)
}

const optionId = (index: number) => `${props.id}-option-${index}`

function onInput(event: Event) {
  model.value = (event.target as HTMLInputElement).value
  open.value = true
  active.value = -1
}

function pick(value: string) {
  model.value = value
  open.value = false
  active.value = -1
  emit('pick', value)
}

async function move(step: 1 | -1) {
  if (!matches.value.length) return
  open.value = true
  const count = matches.value.length
  active.value = (active.value + step + count) % count
  await nextTick()
  list.value
    ?.querySelector(`#${CSS.escape(optionId(active.value))}`)
    ?.scrollIntoView({ block: 'nearest' })
}

// Only a real pointer move highlights an option: when the arrows scroll the list under a
// still pointer, the browser sends moves of 0 px, which would take over the keyboard.
function onHover(event: MouseEvent, index: number) {
  if (event.movementX || event.movementY) active.value = index
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    move(1)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    move(-1)
  } else if (event.key === 'Escape' && expanded.value) {
    event.preventDefault()
    open.value = false
  } else if (event.key === 'Enter') {
    const choice = expanded.value ? matches.value[active.value] : undefined
    if (choice !== undefined) {
      event.preventDefault()
      pick(choice)
    } else if (props.freeText) {
      // Free text: what is typed becomes the value, the form is not submitted.
      event.preventDefault()
      if (model.value.trim()) pick(model.value.trim())
    }
  }
}
</script>

<template>
  <div class="relative">
    <input
      :id="id"
      :name="name"
      :value="model"
      type="text"
      role="combobox"
      autocomplete="off"
      aria-autocomplete="list"
      :aria-expanded="expanded"
      :aria-controls="`${id}-list`"
      :aria-activedescendant="
        expanded && active >= 0 ? optionId(active) : undefined
      "
      :maxlength="maxlength"
      :placeholder="placeholder"
      class="field"
      @input="onInput"
      @keydown="onKeydown"
      @focus="open = true"
      @blur="open = false"
    />
    <!-- mousedown.prevent: the field keeps the focus, so a click picks before blur closes. -->
    <ul
      v-show="expanded"
      :id="`${id}-list`"
      ref="list"
      role="listbox"
      class="absolute inset-x-0 top-full z-20 mt-1.5 max-h-64 overflow-y-auto rounded-lg border border-line-strong bg-raised py-1 shadow-[0_16px_40px_-16px_rgb(0_0_0/0.9)] [scrollbar-width:thin]"
      @mousedown.prevent
    >
      <li
        v-for="(option, index) in matches"
        :id="optionId(index)"
        :key="option"
        role="option"
        :aria-selected="index === active"
        class="cursor-pointer truncate px-3 py-1.5 text-sm transition-colors"
        :class="index === active ? 'bg-raised-2 text-shell' : 'text-shell/75'"
        :title="label(option)"
        @click="pick(option)"
        @mousemove="onHover($event, index)"
      >
        <template v-for="(part, i) in parts(option)" :key="i"
          ><span v-if="part.match" class="font-medium text-yolk">{{
            part.text
          }}</span
          ><template v-else>{{ part.text }}</template></template
        >
      </li>
    </ul>
  </div>
</template>
