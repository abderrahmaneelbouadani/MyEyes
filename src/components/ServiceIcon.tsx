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

/** Vivid glossy 3D orb background from highlight → midtone → shade. */
const orb = (highlight: string, mid: string, shade: string) =>
  `radial-gradient(circle at 28% 16%, ${highlight} 0%, ${mid} 56%, ${shade} 100%)`

/**
 * Real brand marks bundled locally from simple-icons (CC0-1.0), rendered on
 * glossy 3D gradient tiles. Zero network requests — everything ships in the app.
 */
const SERVICES: ServiceRule[] = [
  {
    match: /google(?!.*mail)|accounts\.google/i,
    custom: 'google',
    hex: '#4285F4',
    bg: orb('#ffffff', '#eef2fb', '#d4dcee'),
  },
  { match: /gmail/i, icon: siGmail, hex: '#ea4335', bg: orb('#ffffff', '#f0f3fb', '#d8dff0') },
  { match: /icloud|me\.com/i, icon: siIcloud, hex: '#3693f3', bg: orb('#8fd6ff', '#2e9bf5', '#0b5ec9'), fg: '#ffffff' },
  { match: /apple|itunes|app store/i, icon: siApple, hex: '#4b4e5c', bg: orb('#7b808f', '#353944', '#11131a'), fg: '#f5f3fa' },
  { match: /github/i, icon: siGithub, hex: '#4b4e5c', bg: orb('#727786', '#30333d', '#0e1016'), fg: '#f5f3fa' },
  { match: /amazon|aws/i, icon: siAmazon, hex: '#ff9900', bg: orb('#4d5668', '#1f2532', '#0b0e16'), fg: '#ff9900' },
  { match: /netflix/i, icon: siNetflix, hex: '#e50914', bg: orb('#5c131d', '#25070d', '#090305'), fg: '#e50914' },
  {
    match: /instagram/i,
    icon: siInstagram,
    hex: '#e1306c',
    bg: 'radial-gradient(circle at 28% 16%, #ffe27a 0%, #f77737 26%, #e1306c 55%, #833ab4 80%, #405de6 100%)',
    fg: '#ffffff',
  },
  { match: /facebook|meta|fb\.com/i, icon: siFacebook, hex: '#1877f2', bg: orb('#6ab0ff', '#1877f2', '#0a4fc0'), fg: '#ffffff' },
  {
    match: /twitter|(^|\s)x(\s|$)|x\.com/i,
    icon: siX,
    hex: '#1c1d22',
    bg: orb('#626672', '#262831', '#08090d'),
    fg: '#ffffff',
  },
  { match: /microsoft|outlook|office|live\.com|hotmail/i, custom: 'microsoft', hex: '#00a4ef', bg: orb('#64ccff', '#0e8be8', '#0752a8') },
  { match: /spotify/i, icon: siSpotify, hex: '#1ed760', bg: orb('#7ef5a8', '#1ed760', '#0b8c3e'), fg: '#0b2316' },
  { match: /paypal/i, icon: siPaypal, hex: '#0070ba', bg: orb('#74c6ff', '#0070ba', '#003087'), fg: '#ffffff' },
  { match: /dropbox/i, icon: siDropbox, hex: '#0061ff', bg: orb('#80c6ff', '#0061ff', '#0044b8'), fg: '#ffffff' },
  { match: /linkedin/i, custom: 'linkedin', hex: '#0a66c2', bg: orb('#62c2ff', '#0a66c2', '#08427e') },
  { match: /discord/i, icon: siDiscord, hex: '#5865f2', bg: orb('#a5b1ff', '#5865f2', '#3440c4'), fg: '#ffffff' },
  { match: /chatgpt|openai/i, icon: siOpenai, hex: '#2b3138', bg: orb('#7d8792', '#2b3138', '#0c1014'), fg: '#f5f3fa' },
  { match: /notion/i, icon: siNotion, hex: '#2b2b30', bg: orb('#ffffff', '#ececf1', '#d2d3df'), fg: '#171522' },
  { match: /figma/i, icon: siFigma, hex: '#f24e1e', bg: orb('#ffffff', '#eef0f6', '#d6dbe8'), fg: '#f24e1e' },
  { match: /reddit/i, icon: siReddit, hex: '#ff4500', bg: orb('#ffab70', '#ff4500', '#c22b00'), fg: '#ffffff' },
  { match: /youtube/i, icon: siYoutube, hex: '#ff0000', bg: orb('#ff7a7a', '#ff0000', '#b80000'), fg: '#ffffff' },
  { match: /1password/i, icon: si1password, hex: '#5b4bd6', bg: orb('#b4a8ff', '#5b4bd6', '#3424a0'), fg: '#ffffff' },
  { match: /bitwarden/i, icon: siBitwarden, hex: '#175ddc', bg: orb('#78bcff', '#175ddc', '#0c3690'), fg: '#ffffff' },
  {
    match: /tiktok/i,
    icon: siTiktok,
    hex: '#1c1e24',
    bg: 'radial-gradient(circle at 22% 82%, rgba(0, 242, 234, 0.6), transparent 46%), radial-gradient(circle at 82% 20%, rgba(255, 0, 85, 0.6), transparent 48%), linear-gradient(145deg, #363b47, #0a0c12)',
    fg: '#ffffff',
  },
  { match: /whatsapp/i, icon: siWhatsapp, hex: '#25d366', bg: orb('#72f7a6', '#25d366', '#0f9e4a'), fg: '#ffffff' },
  { match: /telegram/i, icon: siTelegram, hex: '#229ed9', bg: orb('#72d4ff', '#229ed9', '#0b6aa8'), fg: '#ffffff' },
  { match: /snapchat/i, icon: siSnapchat, hex: '#fffc00', bg: orb('#fff8a8', '#fffc00', '#e0bf00'), fg: '#1b1b20' },
  { match: /pinterest/i, icon: siPinterest, hex: '#e60023', bg: orb('#ff7f8c', '#e60023', '#a80018'), fg: '#ffffff' },
  { match: /stripe/i, icon: siStripe, hex: '#635bff', bg: orb('#b3a2ff', '#635bff', '#3f37c9'), fg: '#ffffff' },
  { match: /airbnb/i, icon: siAirbnb, hex: '#ff5a5f', bg: orb('#ffa0a8', '#ff5a5f', '#d13038'), fg: '#ffffff' },
  { match: /uber/i, icon: siUber, hex: '#1f2127', bg: orb('#6c717c', '#23262e', '#08090c'), fg: '#f5f3fa' },
  { match: /ebay/i, icon: siEbay, hex: '#3665f3', bg: orb('#82bcff', '#3665f3', '#1e3fb8'), fg: '#ffffff' },
  { match: /twitch/i, icon: siTwitch, hex: '#9146ff', bg: orb('#cdaaff', '#9146ff', '#6127c4'), fg: '#ffffff' },
  { match: /bank|chase|wise|revolut|bnp|societe|credit/i, hex: '#9B72F8', bg: orb('#cfb4ff', '#9b72f8', '#5c35c2'), letter: '$' },
]

const LINKEDIN_PATH =
  'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z'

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
}: {
  name: string
  hint?: string
  size?: number
}) {
  const haystack = `${name} ${hint ?? ''}`
  const rule = SERVICES.find((s) => s.match.test(haystack))
  const markSize = Math.round(size * 0.56)
  const isLarge = size > 44
  const glyphSize = isLarge ? Math.round(size * 0.44) : Math.round(size * 0.4)

  if (rule) {
    const hex = rule.hex ?? (rule.icon ? `#${rule.icon.hex}` : '#9B72F8')
    const bg = rule.bg ?? orb('#cfb4ff', hex, '#5c35c2')
    return (
      <span
        className="service-icon service-icon--brand"
        style={{ width: size, height: size, background: bg, borderRadius: isLarge ? 17 : 13 }}
        aria-hidden="true"
      >
        <BrandMark rule={rule} markSize={isLarge ? markSize + 6 : markSize} />
      </span>
    )
  }

  return (
    <span
      className={`service-icon service-icon--monogram avatar--tone-${avatarTone(name)}`}
      style={{ width: size, height: size, fontSize: glyphSize, borderRadius: isLarge ? 17 : 13 }}
      aria-hidden="true"
    >
      {(name.trim()[0] || '?').toUpperCase()}
    </span>
  )
}
