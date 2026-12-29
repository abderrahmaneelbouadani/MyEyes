import { siInstagram, siSpotify } from 'simple-icons'
import type { PasswordCategory } from '../types'

const orb = (highlight: string, mid: string, shade: string) =>
  `radial-gradient(circle at 28% 16%, ${highlight} 0%, ${mid} 56%, ${shade} 100%)`

interface CategoryStyle {
  bg: string
  glyph: 'grid' | 'instagram' | 'card' | 'windows' | 'cap' | 'bag' | 'play' | 'sparkle'
}

const CATEGORY_STYLES: Record<'All' | PasswordCategory, CategoryStyle> = {
  All: { bg: orb('#d7bdff', '#9b72f8', '#5c35c2'), glyph: 'grid' },
  'Social Media': {
    bg: 'radial-gradient(circle at 28% 16%, #ffe27a 0%, #f77737 26%, #e1306c 55%, #833ab4 80%, #405de6 100%)',
    glyph: 'instagram',
  },
  Banking: { bg: orb('#80e5c8', '#12a57a', '#075c47'), glyph: 'card' },
  Work: { bg: orb('#64ccff', '#0e8be8', '#0752a8'), glyph: 'windows' },
  Education: { bg: orb('#ffd685', '#f59e0b', '#b45c00'), glyph: 'cap' },
  Shopping: { bg: orb('#ff9d7a', '#f26522', '#b53400'), glyph: 'bag' },
  Entertainment: {
    bg: 'radial-gradient(circle at 28% 16%, #7ef5a8 0%, #1ed760 55%, #0b7a3b 100%)',
    glyph: 'play',
  },
  Other: { bg: orb('#c8c4d8', '#6c6880', '#2d2a3a'), glyph: 'sparkle' },
}

function Glyph({ glyph }: { glyph: CategoryStyle['glyph'] }) {
  switch (glyph) {
    case 'instagram':
      return (
        <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
          <path fill="#ffffff" d={siInstagram.path} />
        </svg>
      )
    case 'play':
      return (
        <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
          <path fill="#081b10" d={siSpotify.path} />
        </svg>
      )
    case 'windows':
      return (
        <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
          <rect x="1" y="1" width="9.6" height="9.6" fill="#f25022" />
          <rect x="13.4" y="1" width="9.6" height="9.6" fill="#7fba00" />
          <rect x="1" y="13.4" width="9.6" height="9.6" fill="#00a4ef" />
          <rect x="13.4" y="13.4" width="9.6" height="9.6" fill="#ffb900" />
        </svg>
      )
    case 'card':
      return (
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
          <rect x="2.5" y="5" width="19" height="14" rx="3" stroke="#ffffff" strokeWidth="2" />
          <path d="M2.5 10h19M6.5 15h4" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )
    case 'cap':
      return (
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
          <path d="M2 9.5 12 5l10 4.5-10 4.5L2 9.5Z" stroke="#ffffff" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5M21 10v5" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      )
    case 'bag':
      return (
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
          <path d="M4 8h16l-1.2 12H5.2L4 8Z" stroke="#ffffff" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M8.5 8V6.5a3.5 3.5 0 0 1 7 0V8" stroke="#ffffff" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      )
    case 'sparkle':
      return (
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
          <path d="m12 3 2.1 6.9L21 12l-6.9 2.1L12 21l-2.1-6.9L3 12l6.9-2.1L12 3Z" stroke="#ffffff" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      )
    case 'grid':
    default:
      return (
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="2.2" fill="#ffffff" />
          <circle cx="16" cy="8" r="2.2" fill="#ffffff" />
          <circle cx="8" cy="16" r="2.2" fill="#ffffff" />
          <circle cx="16" cy="16" r="2.2" fill="#ffffff" />
        </svg>
      )
  }
}

/** Glossy 3D category logo used inside filter chips and section headings. */
export function CategoryIcon({
  category,
  size = 20,
}: {
  category: 'All' | PasswordCategory
  size?: number
}) {
  const style = CATEGORY_STYLES[category] ?? CATEGORY_STYLES.Other
  return (
    <span
      className="category-icon"
      style={{ width: size, height: size, background: style.bg, borderRadius: Math.round(size * 0.36) }}
      aria-hidden="true"
    >
      <Glyph glyph={style.glyph} />
    </span>
  )
}
