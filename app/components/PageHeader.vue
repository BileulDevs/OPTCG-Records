<script setup lang="ts">
const props = defineProps<{ eyebrow: string; title: string }>()

/** A long word ("Personnages") is not cut in two on a phone: the title shrinks to fit it. */
const longestWord = computed(() =>
  Math.max(
    1,
    ...(props.title.match(/\p{Script=Latin}+/gu) ?? []).map(titleWidth),
  ),
)
</script>

<template>
  <header
    class="grid gap-6 border-b border-line pb-8 lg:grid-cols-12 lg:items-end"
  >
    <div class="@container lg:col-span-7">
      <p class="eyebrow">{{ eyebrow }}</p>
      <h1
        class="display mt-3 text-[min(var(--size),calc(100cqi/var(--word)))] leading-none wrap-anywhere [--size:3rem] sm:[--size:4.5rem]"
        :style="{ '--word': longestWord }"
      >
        {{ title }}
      </h1>
      <div
        v-if="$slots.lead"
        class="mt-6 max-w-2xl text-lg leading-relaxed text-muted"
      >
        <slot name="lead" />
      </div>
    </div>
    <div v-if="$slots.aside" class="lg:col-span-5 lg:justify-self-end">
      <slot name="aside" />
    </div>
  </header>
</template>
