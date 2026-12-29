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
  bg?: string
  fg?: string
  custom?: 'google' | 'microsoft' | 'linkedin'
  letter?: string
}

/**
 * Simple, recognizable brand marks bundled locally from simple-icons (CC0-1.0).
 * Zero network requests — everything ships inside the app bundle.
 */
const SERVICES: ServiceRule[] = [
  { match: /google(?!.*mail)|accounts\.google/i, custom: 'google', hex: '#4285F4' },
  { match: /gmail/i, icon: siGmail },
  { match: /icloud|me\.com/i, icon: siIcloud, fg: '#ffffff', hex: '#3693f3' },
  { match: /apple|itunes|app store/i, icon: siApple, fg: '#f5f3fa', hex: '#6e7280' },
  { match: /github/i, icon: siGithub, fg: '#f5f3fa', hex: '#6e7280' },
  { match: /amazon|aws/i, icon: siAmazon, hex: '#ff9900' },
  { match: /netflix/i, icon: siNetflix },
  { match: /instagram/i, icon: siInstagram, hex: '#e1306c' },
  { match: /facebook|meta|fb\.com/i, icon: siFacebook },
  { match: /twitter|(^|\s)x(\s|$)|x\.com/i, icon: siX, fg: '#f5f3fa', hex: '#1c1d22' },
  { match: /microsoft|outlook|office|live\.com|hotmail/i, custom: 'microsoft', hex: '#00a4ef' },
  { match: /spotify/i, icon: siSpotify },
  { match: /paypal/i, icon: siPaypal },
  { match: /dropbox/i, icon: siDropbox },
  { match: /linkedin/i, custom: 'linkedin', hex: '#0a66c2' },
  { match: /discord/i, icon: siDiscord },
  { match: /chatgpt|openai/i, icon: siOpenai },
  { match: /notion/i, icon: siNotion, fg: '#171522', hex: '#6e7280' },
  { match: /figma/i, icon: siFigma },
  { match: /reddit/i, icon: siReddit },
  { match: /youtube/i, icon: siYoutube },
  { match: /1password/i, icon: si1password },
  { match: /bitwarden/i, icon: siBitwarden },
  { match: /tiktok/i, icon: siTiktok, fg: '#f5f3fa', hex: '#1c1d22' },
  { match: /whatsapp/i, icon: siWhatsapp },
  { match: /telegram/i, icon: siTelegram },
  { match: /snapchat/i, icon: siSnapchat, fg: '#171522' },
  { match: /pinterest/i, icon: siPinterest },
  { match: /stripe/i, icon: siStripe },
  { match: /airbnb/i, icon: siAirbnb },
  { match: /uber/i, icon: siUber, fg: '#f5f3fa', hex: '#6e7280' },
  { match: /ebay/i, icon: siEbay },
  { match: /twitch/i, icon: siTwitch },
  { match: /bank|chase|wise|revolut|bnp|societe|credit/i, hex: '#9B72F8', letter: '$' },
]

const LINKEDIN_PATH =
  'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z'

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '')
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
  const num = parseInt(full, 16)
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`
}

function BrandMark({ rule, markSize }: { rule: ServiceRule; markSize: number }) {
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
        <path fill="#ffffff" d={LINKEDIN_PATH} />
      </svg>
    )
  }
  if (rule.icon) {
    const color = rule.fg ?? `#${rule.icon.hex}`
    return (
      <svg viewBox="0 0 24 24" width={markSize} height={markSize} aria-hidden="true">
        <path fill={color} d={rule.icon.path} />
      </svg>
    )
  }
  return <span className="service-letter" style={{ color: rule.fg }}>{rule.letter}</span>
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
  /** Solid brand-colour tile for the Social Media division. */
  flat?: boolean
}) {
  const haystack = `${name} ${hint ?? ''}`
  const rule = SERVICES.find((s) => s.match.test(haystack))
  const markSize = Math.round(size * 0.56)
  const isLarge = size > 44
  const glyphSize = isLarge ? Math.round(size * 0.44) : Math.round(size * 0.4)

  if (rule) {
    const hex = rule.hex ?? (rule.icon ? `#${rule.icon.hex}` : '#9B72F8')
    const solid = flat ? hex : undefined
    const bg =
      rule.bg ??
      (flat
        ? hex
        : `linear-gradient(150deg, ${hexToRgba(hex, 0.26)}, ${hexToRgba(hex, 0.12)})`)
    const foreground = flat && !rule.fg && !rule.custom && !rule.letter ? '#ffffff' : rule.fg
    const flatRule = foreground ? { ...rule, fg: foreground } : rule
    return (
      <span
        className={`service-icon service-icon--brand${flat ? ' service-icon--flat' : ''}`}
        style={{
          width: size,
          height: size,
          background: bg,
          borderRadius: isLarge ? 16 : 12,
          borderColor: solid ? 'transparent' : hexToRgba(hex, 0.22),
        }}
        aria-hidden="true"
      >
        <BrandMark rule={flatRule} markSize={isLarge ? markSize + 6 : markSize} />
      </span>
    )
  }

  return (
    <span
      className={`service-icon service-icon--monogram avatar--tone-${avatarTone(name)}`}
      style={{ width: size, height: size, fontSize: glyphSize, borderRadius: isLarge ? 16 : 12 }}
      aria-hidden="true"
    >
      {(name.trim()[0] || '?').toUpperCase()}
    </span>
  )
}
