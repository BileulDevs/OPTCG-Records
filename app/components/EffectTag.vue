<script setup lang="ts">
const props = defineProps<{ label: string; keyword?: boolean }>()

const TONES = {
  blue: 'bg-tag-blue text-white',
  pink: 'bg-tag-pink text-white',
  red: 'bg-tag-red text-white',
  yellow: 'bg-tag-yellow text-on-yolk',
  black: 'bg-tag-black text-white ring-1 ring-white/15',
  // The cards' orange with white text, as printed (see --color-tag-orange).
  orange: 'bg-tag-orange text-white',
}

const tone = computed(() => {
  const label = props.label
  if (props.keyword) return TONES.orange
  if (label === 'Once Per Turn') return TONES.pink
  if (label === 'Counter') return TONES.red
  if (label === 'Trigger') return TONES.yellow
  if (label.startsWith('DON!!')) return TONES.black
  return TONES.blue
})
</script>

<template>
  <span
    class="inline-flex items-center rounded-[4px] px-2 py-0.5 text-[0.75rem] leading-5 font-medium"
    :class="tone"
  >
    {{ label }}
  </span>
</template>
