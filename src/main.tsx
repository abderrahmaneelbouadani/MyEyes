import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

/**
 * Viewport + design scale.
 *
 * 1. Phones render a 350pt design column scaled to the real layout width. The
 *    whole UI keeps the Design Package proportions while being slightly larger
 *    and more comfortable to read, and it stays stable under Safari page zoom
 *    or "Request Desktop Website".
 * 2. Home Screen (standalone) web apps on iOS can launch with a viewport that
 *    is one status-bar shorter than the screen (`100dvh`, `innerHeight` and
 *    `visualViewport.height` are all short), which leaves an unpaintable band
 *    below the tab bar. Sizing the document from `100vh` makes iOS grow the
 *    web view to the full screen (the fix documented for iOS 18). On builds
 *    where the band truly cannot be painted we stop waiting after a short
 *    grace period, keep the UI inside the visible viewport, and let the
 *    opaque tab-bar background fill the strip instead.
 * 3. The on-screen keyboard is detected from the dropped visual viewport so
 *    sheets and editors can fit above it without treating the standalone
 *    viewport shortfall as a keyboard.
 */
const DESIGN_WIDTH = 350
const KEYBOARD_MIN_HEIGHT = 120
const STANDALONE_GROW_GRACE_MS = 1500

const heightProbe = document.createElement('div')
heightProbe.setAttribute('aria-hidden', 'true')
heightProbe.style.cssText =
  'position:fixed;top:0;left:0;width:1px;height:100vh;visibility:hidden;pointer-events:none;z-index:-1'
document.body.appendChild(heightProbe)

const standaloneGraceUntil = performance.now() + STANDALONE_GROW_GRACE_MS
let growFallbackTimer = 0
let baselineShortfall = 0

function isStandalone() {
  const nav = navigator as Navigator & { standalone?: boolean }
  return (
    nav.standalone === true ||
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    window.matchMedia?.('(display-mode: fullscreen)').matches === true
  )
}

function isPhonePortrait() {
  const screenMin = Math.min(
    window.screen?.width || window.innerWidth,
    window.screen?.height || window.innerHeight,
  )
  const phoneUa = /iPhone|iPod/i.test(navigator.userAgent)
  const touchPhone = (navigator.maxTouchPoints ?? 0) > 0 && screenMin <= 500
  return (phoneUa || touchPhone) && window.innerHeight >= window.innerWidth
}

function scheduleStandaloneFallback() {
  window.clearTimeout(growFallbackTimer)
  growFallbackTimer = window.setTimeout(syncVisualViewport, STANDALONE_GROW_GRACE_MS + 100)
}

function syncVisualViewport() {
  const docEl = document.documentElement
  const viewportRoot = document.getElementById('root')
  const vv = window.visualViewport
  const layoutW = Math.round(window.innerWidth)
  const layoutH = Math.round(window.innerHeight)
  const standalone = isStandalone()
  const probeH = heightProbe.getBoundingClientRect().height || layoutH

  // In an installed iOS app `100vh` is the full screen while the initial
  // viewport can be short by the status-bar inset. Give iOS the full height
  // first; if it never grows the web view, fall back to the paintable height.
  let fullH = layoutH
  const waitingForGrowth = standalone && probeH - layoutH > 2
  if (waitingForGrowth && performance.now() < standaloneGraceUntil) {
    fullH = probeH
  }
  if (fullH < 200) fullH = layoutH

  const scale = isPhonePortrait() ? Math.max(1, layoutW / DESIGN_WIDTH) : 1
  docEl.style.setProperty('--ui-scale', String(scale))
  docEl.style.setProperty('--app-height', `${fullH / scale}px`)

  if (viewportRoot) {
    // The root keeps an unscaled layout height so the document itself fills
    // `100vh` / the visible viewport and iOS can grow the installed-app view.
    // Its children are scaled into the real layout width.
    viewportRoot.style.width = `${layoutW / scale}px`
    viewportRoot.style.height = `${fullH}px`
    viewportRoot.style.transform = scale > 1 ? `scale(${scale})` : ''
  }

  const visibleRaw = vv?.height ?? fullH
  const topRaw = vv ? Math.max(0, vv.offsetTop) : 0
  const zoomed = !!vv && vv.scale > 1.01
  let keyboardOpen = false
  let keyboard = 0

  if (vv && !zoomed) {
    const covered = Math.max(0, fullH - visibleRaw - topRaw)
    const delta = covered - baselineShortfall
    if (delta > KEYBOARD_MIN_HEIGHT) {
      keyboardOpen = true
      keyboard = delta
    } else if (covered < KEYBOARD_MIN_HEIGHT) {
      // Remember small persistent platform offsets (installed-app status bar
      // shortfall) so they are never mistaken for a keyboard.
      baselineShortfall = covered
    }
  }

  const vvHeight = keyboardOpen ? visibleRaw : fullH
  const vvTop = keyboardOpen ? topRaw : 0
  docEl.style.setProperty('--vv-height', `${vvHeight / scale}px`)
  docEl.style.setProperty('--vv-top', `${vvTop / scale}px`)
  docEl.style.setProperty('--vv-keyboard', `${keyboard / scale}px`)
}

syncVisualViewport()
scheduleStandaloneFallback()
window.addEventListener('resize', syncVisualViewport)
window.addEventListener('orientationchange', syncVisualViewport)
window.addEventListener('pageshow', syncVisualViewport)
window.addEventListener('load', syncVisualViewport)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') syncVisualViewport()
})
window.visualViewport?.addEventListener('resize', syncVisualViewport)
window.visualViewport?.addEventListener('scroll', syncVisualViewport)
requestAnimationFrame(syncVisualViewport)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Register the offline service worker in production builds only.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  let reloading = false
  let hadController = Boolean(navigator.serviceWorker.controller)
  const reloadForUpdate = () => {
    if (reloading) return
    reloading = true
    // Reload once so iOS PWA clients never stay stuck on an old cached bundle.
    window.location.reload()
  }

  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data?.type === 'MYEYES_UPDATE') reloadForUpdate()
  })
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const shouldReload = hadController
    hadController = true
    if (shouldReload) reloadForUpdate()
  })

  window.addEventListener('load', () => {
    const swUrl = `${import.meta.env.BASE_URL}service-worker.js`
    navigator.serviceWorker
      .register(swUrl, { updateViaCache: 'none' })
      .then((reg) => {
        void reg.update()
        if (reg.waiting) reg.waiting.postMessage({ type: 'MYEYES_SKIP_WAITING' })
      })
      .catch(() => {
        // Offline support is best-effort; the app still works online.
      })
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        navigator.serviceWorker
          .getRegistration()
          .then((reg) => void reg?.update())
          .catch(() => {})
      }
    })
  })
}
