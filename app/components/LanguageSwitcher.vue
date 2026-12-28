<script setup lang="ts">
const { t, locale, locales, setLocale } = useI18n()

function onChange(event: Event) {
  setLocale((event.target as HTMLSelectElement).value as typeof locale.value)
}

/** "JP" like the Japanese prints, though the code of the language is "ja". */
const shortName = (code: string) => (code === 'ja' ? 'JP' : code.toUpperCase())
</script>

<template>
  <!-- inline: as wide as the button, so the arrow stays in it (a footer list item is full width). -->
  <label class="relative inline-flex items-center">
    <span class="sr-only">{{ t('common.language') }}</span>
    <!-- :selected as well: the server does not render the :value of a select. -->
    <select
      :value="locale"
      class="cursor-pointer appearance-none rounded-full border border-white/15 bg-transparent py-1 pr-6 pl-2.5 font-mono text-[0.6875rem] tracking-wider pointer-coarse:text-base text-shell/75 uppercase transition-colors hover:border-shell hover:text-shell"
      @change="onChange"
    >
      <option
        v-for="option in locales"
        :key="option.code"
        :value="option.code"
        :selected="option.code === locale"
        :lang="option.language"
        :label="shortName(option.code)"
        class="bg-page text-shell"
      >
        {{ option.name }}
      </option>
    </select>
    <span
      class="pointer-events-none absolute right-2 text-[0.5rem] text-muted"
      aria-hidden="true"
      >▾</span
    >
  </label>
</template>
