import { useEffect, useRef, useState } from 'react'
import { prefersReducedMotion } from './motion'

export { prefersReducedMotion }

/**
 * Keeps an overlay (sheet / dialog) mounted for its 340ms exit animation,
 * mirroring the prototype's `.scrim.enter` → `.scrim.closing` lifecycle.
 */
export function useOverlayTransition(open: boolean, duration = 340) {
  const [state, setState] = useState({ rendered: open, closing: false })
  const renderedRef = useRef(open)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
    if (open) {
      renderedRef.current = true
      setState({ rendered: true, closing: false })
    } else if (renderedRef.current) {
      if (prefersReducedMotion()) {
        renderedRef.current = false
        setState({ rendered: false, closing: false })
        return
      }
      setState({ rendered: true, closing: true })
      timer.current = window.setTimeout(() => {
        timer.current = null
        renderedRef.current = false
        setState({ rendered: false, closing: false })
      }, duration)
    }
  }, [open, duration])

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )

  return { rendered: state.rendered, closing: state.closing }
}
