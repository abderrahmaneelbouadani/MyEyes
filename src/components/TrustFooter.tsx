import { ShieldCheckIcon } from './Icons'

/**
 * Reassures the user that everything stays on this device and is encrypted.
 * Rendered only in Settings so the working screens stay focused on content.
 */
export function TrustFooter() {
  return (
    <p className="trust-foot">
      <ShieldCheckIcon size={13} />
      <span>100% local · AES-256-GCM encrypted · Works offline</span>
    </p>
  )
}
