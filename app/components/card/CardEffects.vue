<script setup lang="ts">
import { KEYWORD_REMINDERS } from '#shared/card-values'
import type { CardItem } from '#shared/schemas/card'

defineProps<{ card: CardItem }>()

const reminderOf = (keyword: string) =>
  KEYWORD_REMINDERS[keyword as keyof typeof KEYWORD_REMINDERS]
</script>

<template>
  <!-- A card without effect (vanilla) has no section at all. -->
  <section
    v-if="card.effects.length || card.keywords.length"
    aria-labelledby="effects-title"
  >
    <h2 id="effects-title" class="eyebrow">{{ $t('card.effect') }}</h2>
    <ul class="mt-4 divide-y divide-line border-y border-line">
      <li v-for="keyword in card.keywords" :key="keyword" class="py-5">
        <p class="text-[1.0625rem] leading-relaxed text-shell/90">
          <EffectTag
            :label="keyword"
            keyword
            class="mr-1.5 align-[0.12em]"
          /><span v-if="reminderOf(keyword)" class="text-muted"
            >({{ reminderOf(keyword) }})</span
          >
        </p>
      </li>
      <li v-for="(effect, index) in card.effects" :key="index" class="py-5">
        <p class="text-[1.0625rem] leading-relaxed text-shell/90">
          <EffectTag
            v-for="tag in effectTags(effect)"
            :key="tag"
            :label="tag"
            class="mr-1.5 align-[0.12em]"
          /><CardEffectText :text="effect.text" />
        </p>
      </li>
      <li v-if="card.trigger" class="py-5">
        <p class="text-[1.0625rem] leading-relaxed text-shell/90">
          <EffectTag
            label="Trigger"
            class="mr-1.5 align-[0.12em]"
          /><CardEffectText :text="card.trigger" />
        </p>
      </li>
    </ul>
  </section>
</template>
