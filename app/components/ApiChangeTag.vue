<script lang="ts">
// Drawings from Lucide (https://lucide.dev), ISC License, Copyright (c) Lucide Icons and Contributors.
// The two kinds that can break a program are filled, the others are outlined.
const KINDS = {
  added: {
    look: 'border-added/40 text-added',
    path: 'M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594zM20 2v4M22 4h-4M6 20a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
  },
  changed: {
    look: 'border-line-strong text-muted',
    path: 'M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497zM15 5l4 4',
  },
  breaking: {
    look: 'border-yolk bg-yolk font-medium text-on-yolk',
    path: 'M21.73 18l-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3M12 9v4M12 17h.01',
  },
  deleted: {
    look: 'border-deleted bg-deleted font-medium text-page',
    path: 'M10 11v6M14 11v6M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
  },
}

export type ApiChangeKind = keyof typeof KINDS
</script>

<script setup lang="ts">
defineProps<{ kind: ApiChangeKind }>()
</script>

<template>
  <span
    class="inline-flex items-center gap-1.5 rounded-[4px] border px-2 py-0.5 text-xs"
    :class="KINDS[kind].look"
  >
    <svg
      viewBox="0 0 24 24"
      class="size-3.5 shrink-0"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path :d="KINDS[kind].path" />
    </svg>
    {{ $t(`api.changes.kinds.${kind}`) }}
  </span>
</template>
