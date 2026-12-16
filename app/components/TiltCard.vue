<script setup lang="ts">
const props = withDefaults(defineProps<{ max?: number; scale?: number }>(), {
  max: 10,
  scale: 1.02,
})

const root = useTemplateRef('root')
const tilt = reactive({ x: 0, y: 0, gx: 50, gy: 50, active: false })

let enabled = false
onMounted(() => {
  enabled =
    matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
})

function onMove(event: PointerEvent) {
  if (!enabled || !root.value) return
  const box = root.value.getBoundingClientRect()
  const px = (event.clientX - box.left) / box.width
  const py = (event.clientY - box.top) / box.height
  tilt.x = (0.5 - py) * props.max * 2
  tilt.y = (px - 0.5) * props.max * 2
  tilt.gx = px * 100
  tilt.gy = py * 100
  tilt.active = true
}

function reset() {
  Object.assign(tilt, { x: 0, y: 0, gx: 50, gy: 50, active: false })
}
</script>

<template>
  <div
    ref="root"
    class="group/tilt [perspective:1000px]"
    @pointermove="onMove"
    @pointerleave="reset"
  >
    <div
      class="relative transition-transform duration-500 ease-[var(--ease-out-expo)] [transform-style:preserve-3d]"
      :class="{ 'will-change-transform': tilt.active }"
      :style="{
        transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg) scale(${tilt.active ? scale : 1})`,
      }"
    >
      <slot />
      <div
        class="card-corners pointer-events-none absolute inset-0 opacity-0 mix-blend-soft-light transition-opacity duration-300"
        :class="{ 'opacity-100': tilt.active }"
        :style="{
          background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgb(255 255 255 / 0.55), transparent 55%)`,
        }"
        aria-hidden="true"
      />
    </div>
  </div>
</template>
