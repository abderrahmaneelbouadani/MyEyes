import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

interface ScreenMotionOptions {
  /** Unique key for the current view (tab + subview). */
  route: string
  /** Depth used to pick push (deeper), pop (shallower) or fade (same level). */
  depth: number
  /** Key that changes when a filter, category or tab changes in place. */
  filter?: string
}

interface MotionMemory {
  route: string | null
  depth: number
  filter: string
}

/**
 * Mirrors the prototype's render() motion pass:
 * - route change: `.in-push` / `.in-pop` / `.in-fade` + staggered `.rise`
 * - filter change: staggered `.rise` on groups / notes / empty states / headings
 */
let lastMotion: MotionMemory = { route: null, depth: 0, filter: '' }

export function useScreenMotion({ route, depth, filter = '' }: ScreenMotionOptions) {
  const rootRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return

    const previous = lastMotion
    const first = previous.route === null
    const changed = !first && previous.route !== route
    const filterChanged =
      !first && !changed && previous.route === route && previous.filter !== filter
    const calm = prefersReducedMotion()

    if (!calm) {
      if (changed) {
        const kind = depth > previous.depth ? 'push' : depth < previous.depth ? 'pop' : 'fade'
        root.querySelectorAll<HTMLElement>(':scope > .nav, :scope > .scroll').forEach((el) => {
          el.classList.remove('in-push', 'in-pop', 'in-fade')
          void el.offsetWidth
          el.classList.add(`in-${kind}`)
        })
      }

      if (changed || first) {
        const scroll = root.querySelector<HTMLElement>('.scroll')
        scroll?.querySelectorAll<HTMLElement>(':scope > *').forEach((el, index) => {
          el.style.setProperty('--d', `${Math.min(index, 8) * 55}ms`)
          el.classList.remove('rise')
          void el.offsetWidth
          el.classList.add('rise')
        })
      } else if (filterChanged) {
        root
          .querySelectorAll<HTMLElement>('.scroll .group, .scroll .note, .scroll .empty, .scroll h3')
          .forEach((el, index) => {
            el.style.setProperty('--d', `${Math.min(index, 6) * 50}ms`)
            el.classList.remove('rise')
            void el.offsetWidth
            el.classList.add('rise')
          })
      }
    }

    lastMotion = { route, depth, filter }

    // Keep the motion memory in sync when the whole app leaves the unlocked shell.
    return undefined
  }, [route, depth, filter])

  return rootRef
}

/** Resets transition memory when returning to the lock screen or starting fresh. */
export function resetScreenMotion() {
  lastMotion = { route: null, depth: 0, filter: '' }
}

/** Counts from 0 to `target` over 900ms with an ease-out cubic curve. */
export function useCountUp(target: number, duration = 900) {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? target : 0))
  const previousTarget = useRef(target)

  useEffect(() => {
    if (prefersReducedMotion()) {
      previousTarget.current = target
      setValue(target)
      return
    }
    // After the initial count-up, data changes update immediately like the prototype.
    if (previousTarget.current !== target) {
      previousTarget.current = target
      setValue(target)
      return
    }
    previousTarget.current = target
    let raf = 0
    const start = performance.now()
    setValue(0)
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / duration)
      setValue(Math.round(target * (1 - (1 - k) ** 3)))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, duration])

  return value
}

/** Copy button feedback: tick for 1100ms, then back to the copy glyph with a pop. */
export function useCopyFeedback(duration = 1100) {
  const [copied, setCopied] = useState(false)
  const [pop, setPop] = useState(false)
  const timer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )

  const trigger = useCallback(() => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    setPop(true)
    setCopied(true)
    timer.current = window.setTimeout(() => {
      timer.current = null
      setCopied(false)
    }, duration)
  }, [duration])

  return { copied, pop, trigger }
}
