let clearTimer: ReturnType<typeof setTimeout> | null = null

export interface CopyResult {
  ok: boolean
  clearScheduled: boolean
}

export function cancelClipboardClear(): void {
  if (clearTimer !== null) {
    clearTimeout(clearTimer)
    clearTimer = null
  }
}

export async function copyToClipboard(
  text: string,
  autoClear: boolean,
  delayMs = 20_000,
): Promise<CopyResult> {
  cancelClipboardClear()
  let ok = false
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      ok = true
    }
  } catch {
    ok = false
  }

  if (!ok) {
    // Legacy fallback for browsers that gate the async Clipboard API.
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    area.style.pointerEvents = 'none'
    document.body.appendChild(area)
    area.select()
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    document.body.removeChild(area)
  }

  if (!ok || !autoClear) return { ok, clearScheduled: false }

  // Best effort only: iOS Safari frequently requires a fresh user gesture or
  // permission prompt for every subsequent clipboard write.
  clearTimer = setTimeout(() => {
    clearTimer = null
    navigator.clipboard?.writeText('').catch(() => {
      // Browser denied clearing — nothing else we can safely do.
    })
  }, delayMs)

  return { ok, clearScheduled: true }
}

/** Immediately attempt to clear the clipboard when locking the vault. */
export function clearClipboardNow(): void {
  cancelClipboardClear()
  navigator.clipboard?.writeText('').catch(() => {
    // Ignore; iOS may refuse without user gesture.
  })
}
