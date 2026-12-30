import type { RouterConfig } from '@nuxt/schema'
import { START_LOCATION } from 'vue-router'

/** Longest wait for a page to grow tall enough to restore its scroll position. */
const RESTORE_TIMEOUT_MS = 2000

/** Resolves once the page can scroll down to `top` (its lists loaded), or after a timeout. */
function tallEnough(top: number): Promise<void> {
  const start = performance.now()
  return new Promise((resolve) => {
    const check = () => {
      const reachable =
        document.documentElement.scrollHeight - window.innerHeight >= top
      if (reachable || performance.now() - start > RESTORE_TIMEOUT_MS) resolve()
      else requestAnimationFrame(check)
    }
    check()
  })
}

/** The scroll-mt of an anchor target, so a jump stops under the sticky header. */
function marginTop(hash: string): number {
  const el = document.querySelector(hash)
  return el ? Number.parseFloat(getComputedStyle(el).scrollMarginTop) || 0 : 0
}

export default {
  // Back and forward come back where the visitor was, once the page has its content;
  // a new page starts at the top; a query change (filters, variant) keeps the scroll, but the
  // next page of a list starts at the top of the list.
  // Like Nuxt's own scrollBehavior, the scroll waits for the old page to finish fading
  // out (page transition): moving it while it is still shown makes it jump for a frame.
  scrollBehavior(to, from, savedPosition) {
    const nuxtApp = useNuxtApp()
    const router = useRouter()
    if (from === START_LOCATION) return savedPosition ?? false
    if (to.path === from.path && !savedPosition) {
      const nextPage = to.query.page && to.query.page !== from.query.page
      const target =
        to.hash && to.hash !== from.hash ? to.hash : nextPage && '#results'
      return target && document.querySelector(target)
        ? { el: target, top: marginTop(target) }
        : false
    }
    return new Promise((resolve) => {
      const scroll = async () => {
        await nextTick() // the entering page is in the DOM
        if (router.currentRoute.value.fullPath !== to.fullPath)
          return resolve(false)
        if (savedPosition) {
          await tallEnough(savedPosition.top)
          resolve({ ...savedPosition, behavior: 'instant' })
        } else if (to.hash) {
          resolve({ el: to.hash, top: marginTop(to.hash), behavior: 'instant' })
        } else {
          resolve({ left: 0, top: 0, behavior: 'instant' })
        }
      }
      nuxtApp.hooks.hookOnce('page:loading:end', () => {
        const leaving = nuxtApp['~transitionPromise']
        if (leaving) leaving.then(scroll)
        else scroll()
      })
    })
  },
} satisfies RouterConfig
