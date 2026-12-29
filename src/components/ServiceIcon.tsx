import { useId } from 'react'
import {
  si1password,
  siAirbnb,
  siAmazon,
  siApple,
  siBitwarden,
  siDiscord,
  siDropbox,
  siEbay,
  siFacebook,
  siFigma,
  siGithub,
  siGmail,
  siIcloud,
  siInstagram,
  siNetflix,
  siNotion,
  siOpenai,
  siPaypal,
  siPinterest,
  siReddit,
  siSnapchat,
  siSpotify,
  siStripe,
  siTelegram,
  siTiktok,
  siTwitch,
  siUber,
  siWhatsapp,
  siX,
  siYoutube,
  type SimpleIcon,
} from 'simple-icons'
import { avatarTone } from '../lib/format'

interface ServiceRule {
  match: RegExp
  icon?: SimpleIcon
  hex?: string
  fg?: string
  custom?: 'google' | 'instagram' | 'facebook' | 'microsoft' | 'linkedin'
  letter?: string
}

/**
 * Recognizable brand marks bundled locally from simple-icons (CC0-1.0).
 * Bare, clean glyphs on a neutral surface — zero network requests.
 */
const SERVICES: ServiceRule[] = [
  { match: /google(?!.*mail)|accounts\.google/i, custom: 'google' },
  { match: /gmail/i, icon: siGmail },
  { match: /icloud|me\.com/i, icon: siIcloud, fg: '#3693f3' },
  { match: /apple|itunes|app store/i, icon: siApple, fg: 'var(--mark-ink)' },
  { match: /github/i, icon: siGithub, fg: 'var(--mark-ink)' },
  { match: /amazon|aws/i, icon: siAmazon, fg: '#ff9900' },
  { match: /netflix/i, icon: siNetflix, fg: '#e50914' },
  { match: /instagram/i, icon: siInstagram, custom: 'instagram' },
  { match: /facebook|meta|fb\.com/i, icon: siFacebook, custom: 'facebook' },
  { match: /twitter|(^|\s)x(\s|$)|x\.com/i, icon: siX, fg: 'var(--mark-ink)' },
  { match: /microsoft|outlook|office|live\.com|hotmail/i, custom: 'microsoft' },
  { match: /spotify/i, icon: siSpotify, fg: '#1ed760' },
  { match: /paypal/i, icon: siPaypal },
  { match: /dropbox/i, icon: siDropbox, fg: '#0061ff' },
  { match: /linkedin/i, custom: 'linkedin' },
  { match: /discord/i, icon: siDiscord, fg: '#5865f2' },
  { match: /chatgpt|openai/i, icon: siOpenai, fg: 'var(--mark-ink)' },
  { match: /notion/i, icon: siNotion, fg: 'var(--mark-ink)' },
  { match: /figma/i, icon: siFigma },
  { match: /reddit/i, icon: siReddit, fg: '#ff4500' },
  { match: /youtube/i, icon: siYoutube, fg: '#ff0000' },
  { match: /1password/i, icon: si1password, fg: '#0572ec' },
  { match: /bitwarden/i, icon: siBitwarden, fg: '#175ddc' },
  { match: /tiktok/i, icon: siTiktok, fg: 'var(--mark-ink)' },
  { match: /whatsapp/i, icon: siWhatsapp, fg: '#25d366' },
  { match: /telegram/i, icon: siTelegram, fg: '#26a5e4' },
  { match: /snapchat/i, icon: siSnapchat, fg: '#fffc00' },
  { match: /pinterest/i, icon: siPinterest, fg: '#e60023' },
  { match: /stripe/i, icon: siStripe, fg: '#635bff' },
  { match: /airbnb/i, icon: siAirbnb, fg: '#ff385c' },
  { match: /uber/i, icon: siUber, fg: 'var(--mark-ink)' },
  { match: /ebay/i, icon: siEbay },
  { match: /twitch/i, icon: siTwitch, fg: '#9146ff' },
  { match: /bank|chase|wise|revolut|bnp|societe|credit/i, fg: 'var(--accent)', letter: '$' },
]

const LINKEDIN_PATH =
  'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z'

function BrandMark({ rule, markSize }: { rule: ServiceRule; markSize: number }) {
  const uid = useId().replace(/:/g, '')

  if (rule.custom === 'google') {
    return (
      <svg viewBox="0 0 24 24" width={markSize} height={markSize} aria-hidden="true">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
      </svg>
    )
  }
  if (rule.custom === 'instagram') {
    return (
      <svg viewBox="0 0 24 24" width={markSize} height={markSize} aria-hidden="true">
        <defs>
          <linearGradient id={`ig-${uid}`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffd600" />
            <stop offset="28%" stopColor="#ff7a00" />
            <stop offset="58%" stopColor="#e1306c" />
            <stop offset="82%" stopColor="#c13584" />
            <stop offset="100%" stopColor="#5851db" />
          </linearGradient>
        </defs>
        <rect x="0.6" y="0.6" width="22.8" height="22.8" rx="6.8" fill={`url(#ig-${uid})`} />
        <circle cx="12" cy="12" r="5.3" fill="none" stroke="#fff" strokeWidth="2" />
        <circle cx="17.5" cy="6.5" r="1.35" fill="#fff" />
      </svg>
    )
  }
  if (rule.custom === 'facebook') {
    return (
      <svg viewBox="0 0 24 24" width={markSize} height={markSize} aria-hidden="true">
        <circle cx="12" cy="12" r="12" fill="#fff" />
        <path fill="#0866FF" d={rule.icon?.path ?? ''} />
      </svg>
    )
  }
  if (rule.custom === 'microsoft') {
    return (
      <svg viewBox="0 0 24 24" width={markSize} height={markSize} aria-hidden="true">
        <rect x="1" y="1" width="9.6" height="9.6" fill="#f25022" />
        <rect x="13.4" y="1" width="9.6" height="9.6" fill="#7fba00" />
        <rect x="1" y="13.4" width="9.6" height="9.6" fill="#00a4ef" />
        <rect x="13.4" y="13.4" width="9.6" height="9.6" fill="#ffb900" />
      </svg>
    )
  }
  if (rule.custom === 'linkedin') {
    return (
      <svg viewBox="0 0 24 24" width={markSize} height={markSize} aria-hidden="true">
        <rect x="0" y="0" width="24" height="24" rx="4" fill="#0a66c2" />
        <path fill="#ffffff" d={LINKEDIN_PATH} />
      </svg>
    )
  }
  if (rule.icon) {
    return (
      <svg viewBox="0 0 24 24" width={markSize} height={markSize} aria-hidden="true">
        <path fill={rule.fg ?? `#${rule.icon.hex}`} d={rule.icon.path} />
      </svg>
    )
  }
  return <span className="service-letter">{rule.letter}</span>
}

export function ServiceIcon({
  name,
  hint,
  size = 42,
  flat = false,
}: {
  name: string
  hint?: string
  size?: number
  /** Bare brand mark on the page surface (used by the Social Media division). */
  flat?: boolean
}) {
  const haystack = `${name} ${hint ?? ''}`
  const rule = SERVICES.find((s) => s.match.test(haystack))
  const markSize = Math.round(size * (flat ? 0.68 : 0.56))
  const glyphSize = Math.round(size * 0.4)

  if (rule) {
    return (
      <span
        className={`service-icon service-icon--brand${flat ? ' service-icon--flat' : ''}`}
        style={{ width: size, height: size, borderRadius: flat ? 10 : 12 }}
        aria-hidden="true"
      >
        <BrandMark rule={rule} markSize={markSize} />
      </span>
    )
  }

  return (
    <span
      className={`service-icon service-icon--monogram avatar--tone-${avatarTone(name)}`}
      style={{ width: size, height: size, fontSize: glyphSize, borderRadius: flat ? 10 : 12 }}
      aria-hidden="true"
    >
      {(name.trim()[0] || '?').toUpperCase()}
    </span>
  )
}
