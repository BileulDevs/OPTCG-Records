<script setup lang="ts">
// The block icon printed in the lower right corner of a card: a Devil Fruit with the block
// number (or X) inside. Traced over an average of the official card images. It is text to
// screen readers through its label.
defineProps<{ block: string | number }>()
</script>

<template>
  <svg
    viewBox="100 -25 625 830"
    role="img"
    :aria-label="$t('blocks.blockNumber', { block })"
  >
    <g fill="none" stroke="currentColor" stroke-linecap="round">
      <path
        stroke-width="36"
        d="M197 97C222 142 252 166 294 166C332 165 366 152 400 136C456 102 510 14 590 14C654 14 694 66 694 122C694 178 654 216 610 216C566 216 526 184 526 148C526 118 560 100 586 104C604 107 614 116 618 128"
      />
    </g>
    <path
      fill="currentColor"
      d="M372 150L424 134C418 168 422 196 440 220H362C380 198 384 174 372 150Z"
    />
    <circle cx="407" cy="501" r="285" fill="currentColor" />
    <text
      transform="translate(407 666) scale(0.86 1)"
      text-anchor="middle"
      font-family="Arial, Helvetica, sans-serif"
      font-weight="700"
      font-size="472"
      class="fill-page"
    >
      {{ block }}
    </text>
  </svg>
</template>
