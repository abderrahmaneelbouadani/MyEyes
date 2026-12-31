import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'

/**
 * Keep CSS aware of the *visual* viewport on iOS. When the on-screen keyboard
 * appears, `100dvh` / `position: fixed` still cover the whole layout viewport,
 * which hides sheet footers (Save / Register passkey) and page bottoms behind
 * the keyboard. These variables let sheets, navigation, and scroll padding
 * shrink to the area that is actually visible.
 *
 * Phones also render a 360pt phone design column scaled to the real layout
 * width. That keeps the UI large and readable like the package preview, and
 * keeps it from shrinking if Safari page zoom or "Request Desktop Website"
 * changes the CSS viewport width. The scale is applied on #root so fixed
 * overlays stay aligned.
 */
const DESIGN_WIDTH = 360

function isPhonePortrait() {
  const screenMin = Math.min(
    window.screen?.width || window.innerWidth,
    window.screen?.height || window.innerHeight,
  )
  const phoneUa = /iPhone|iPod/i.test(navigator.userAgent)
  const touchPhone =
    (navigator.maxTouchPoints ?? 0) > 0 && screenMin <= 500
  return (phoneUa || touchPhone) && window.innerHeight >= window.innerWidth
}

function syncVisualViewport() {
  const docEl = document.documentElement
  const viewportRoot = document.getElementById('root')
  const vv = window.visualViewport
  const layoutW = window.innerWidth
  const layoutH = window.innerHeight
  const scale = isPhonePortrait() ? Math.max(1, layoutW / DESIGN_WIDTH) : 1

  docEl.style.setProperty('--ui-scale', String(scale))

  if (viewportRoot) {
    if (scale > 1) {
      viewportRoot.style.width = `${layoutW / scale}px`
      viewportRoot.style.height = `${layoutH / scale}px`
      viewportRoot.style.transform = `scale(${scale})`
    } else {
      viewportRoot.style.width = ''
      viewportRoot.style.height = ''
      viewportRoot.style.transform = ''
    }
  }

  if (!vv) {
    docEl.style.setProperty('--vv-height', `${layoutH / scale}px`)
    docEl.style.setProperty('--vv-top', '0px')
    docEl.style.setProperty('--vv-keyboard', '0px')
    return
  }
  const keyboard =
    Math.max(0, Math.round(layoutH - vv.height - vv.offsetTop)) / scale
  docEl.style.setProperty('--vv-height', `${vv.height / scale}px`)
  docEl.style.setProperty('--vv-top', `${vv.offsetTop / scale}px`)
  docEl.style.setProperty('--vv-keyboard', `${keyboard}px`)
}

syncVisualViewport()
window.addEventListener('resize', syncVisualViewport)
window.addEventListener('orientationchange', syncVisualViewport)
window.visualViewport?.addEventListener('resize', syncVisualViewport)
window.visualViewport?.addEventListener('scroll', syncVisualViewport)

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
    navigator.serviceWorker.register(swUrl).then((reg) => {
      void reg.update()
      if (reg.waiting) reg.waiting.postMessage({ type: 'MYEYES_SKIP_WAITING' })
    }).catch(() => {
      // Offline support is best-effort; the app still works online.
    })
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        navigator.serviceWorker.getRegistration().then((reg) => void reg?.update()).catch(() => {})
      }
    })
  })
}
