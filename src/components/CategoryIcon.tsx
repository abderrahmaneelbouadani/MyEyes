import type { PasswordCategory } from '../types'

type GlyphName = 'grid' | 'social' | 'card' | 'work' | 'cap' | 'bag' | 'play' | 'sparkle'

const GLYPHS: Record<'All' | PasswordCategory, GlyphName> = {
  All: 'grid',
  'Social Media': 'social',
  Banking: 'card',
  Work: 'work',
  Education: 'cap',
  Shopping: 'bag',
  Entertainment: 'play',
  Other: 'sparkle',
}

function Glyph({ name }: { name: GlyphName }) {
  const common = {
    width: 12,
    height: 12,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }
  switch (name) {
    case 'social':
      return (
        <svg {...common}>
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="m8.6 13.5 6.8 4M8.6 10.5l6.8-4" />
        </svg>
      )
    case 'card':
      return (
        <svg {...common}>
          <rect x="2" y="5" width="20" height="14" rx="3" />
          <path d="M2 10h20M6 15h4" />
        </svg>
      )
    case 'work':
      return (
        <svg {...common}>
          <rect x="2" y="7" width="20" height="14" rx="2" />
          <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2 13h20" />
        </svg>
      )
    case 'cap':
      return (
        <svg {...common}>
          <path d="M2 9 12 5l10 4-10 4L2 9Z" />
          <path d="M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />
        </svg>
      )
    case 'bag':
      return (
        <svg {...common}>
          <path d="M4 8h16l-1 12H5L4 8Z" />
          <path d="M9 8V6a3 3 0 0 1 6 0v2" />
        </svg>
      )
    case 'play':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="m10 8 6 4-6 4V8Z" />
        </svg>
      )
    case 'sparkle':
      return (
        <svg {...common}>
          <path d="m12 3 2 7 7 2-7 2-2 7-2-7-7-2 7-2 2-7Z" />
        </svg>
      )
    case 'grid':
    default:
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      )
  }
}

/** Simple purple-tinted outline icon for category filter chips. */
export function CategoryIcon({
  category,
  size = 19,
}: {
  category: 'All' | PasswordCategory
  size?: number
}) {
  return (
    <span
      className="category-icon"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.34) }}
      aria-hidden="true"
    >
      <Glyph name={GLYPHS[category] ?? 'sparkle'} />
    </span>
  )
}
