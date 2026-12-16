<script setup lang="ts">
/**
 * Background video of the home hero, kept in sync with the pause button through
 * `v-model:playing`. Files in public/videos/, encoded with ffmpeg (no audio, faststart):
 * 1080p for wide screens, 720p below 768px. The browser takes the first it can play: AV1,
 * up to three times lighter, else H.264 (iPhones without an AV1 decoder).
 */
const sources = [
  {
    src: '/videos/hero-1080-av1.mp4',
    type: 'video/mp4; codecs="av01.0.08M.08"',
    media: '(min-width: 768px)',
  },
  {
    src: '/videos/hero-1080.mp4',
    type: 'video/mp4',
    media: '(min-width: 768px)',
  },
  {
    src: '/videos/hero-720-av1.mp4',
    type: 'video/mp4; codecs="av01.0.05M.08"',
  },
  {
    src: '/videos/hero-720.mp4',
    type: 'video/mp4',
  },
]

const playing = defineModel<boolean>('playing', { required: true })

const video = useTemplateRef('video')
const ready = ref(false)
const failed = ref(false)

// A <video> reports a missing source on its last <source>, not on itself; the fallback
// background then shows alone.
function onSourceError(event: Event) {
  if (event.target === video.value?.lastElementChild) failed.value = true
}

// play() can be refused (autoplay blocked, battery saver): the button must then offer "play".
function play(element: HTMLVideoElement) {
  element.play().catch(() => (playing.value = false))
}

watch(playing, (shouldPlay) => {
  const element = video.value
  if (!element || shouldPlay === !element.paused) return
  if (shouldPlay) play(element)
  else element.pause()
})

onMounted(() => {
  const element = video.value
  if (!element) return
  // Moving images are motion: honor the setting, the visitor can still press play.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    playing.value = false
    return
  }
  // preload="none": the file only downloads once the page itself has loaded.
  if (document.readyState === 'complete') play(element)
  else addEventListener('load', () => play(element), { once: true })
})
</script>

<template>
  <div class="absolute inset-0 overflow-hidden bg-page" aria-hidden="true">
    <div class="fallback absolute inset-0" />
    <video
      v-if="!failed"
      ref="video"
      class="absolute inset-0 h-full w-full object-cover transition-opacity duration-[1200ms]"
      :class="ready ? 'opacity-100' : 'opacity-0'"
      muted
      loop
      playsinline
      preload="none"
      disablepictureinpicture
      @canplay="ready = true"
      @error="failed = true"
      @play="playing = true"
      @pause="playing = false"
    >
      <source
        v-for="source in sources"
        :key="source.src"
        :src="source.src"
        :type="source.type"
        :media="source.media"
        @error="onSourceError"
      />
    </video>
    <div class="scrim absolute inset-0" />
    <div class="dot-grid absolute inset-0 opacity-[0.18]" />
  </div>
</template>

<style scoped>
/* Always underneath: a night sea with a yolk glow on the horizon, seen when the video
   cannot play (error, data saver, reduced motion). */
.fallback {
  background:
    radial-gradient(
      60% 40% at 70% 62%,
      rgb(255 197 61 / 0.16),
      transparent 70%
    ),
    radial-gradient(90% 70% at 30% 100%, rgb(30 58 95 / 0.55), transparent 70%),
    linear-gradient(180deg, #0b0c10 0%, #0e1522 60%, #0b0c10 100%);
}

/* Legibility: darker at the bottom and on the left, where the text sits. */
.scrim {
  background:
    linear-gradient(0deg, #0b0c10 0%, rgb(11 12 16 / 0.6) 35%, transparent 70%),
    linear-gradient(90deg, rgb(11 12 16 / 0.75) 0%, transparent 65%);
}

/* The texture of a lab screen. */
.dot-grid {
  background-image: radial-gradient(
    rgb(255 255 255 / 0.5) 0.6px,
    transparent 0.8px
  );
  background-size: 4px 4px;
}
</style>
