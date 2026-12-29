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
 */
function syncVisualViewport() {
  const root = document.documentElement
  const vv = window.visualViewport
  if (!vv) {
    root.style.setProperty('--vv-height', '100dvh')
    root.style.setProperty('--vv-top', '0px')
    root.style.setProperty('--vv-keyboard', '0px')
    return
  }
  const keyboard = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))
  root.style.setProperty('--vv-height', `${Math.round(vv.height)}px`)
  root.style.setProperty('--vv-top', `${Math.round(vv.offsetTop)}px`)
  root.style.setProperty('--vv-keyboard', `${keyboard}px`)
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
