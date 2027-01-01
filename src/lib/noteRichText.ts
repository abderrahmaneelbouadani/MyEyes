import type { Note } from '../types'

/**
 * Safe subset of HTML produced by the note editor. Unknown tags are unwrapped,
 * dangerous elements are dropped, and every attribute (including event
 * handlers and external image URLs) is stripped.
 */

const DROP_WITH_CONTENT = new Set([
  'SCRIPT',
  'STYLE',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'LINK',
  'META',
  'SVG',
  'MATH',
  'TEMPLATE',
  'NOSCRIPT',
  'TITLE',
  'HEAD',
  'IMG',
  'VIDEO',
  'AUDIO',
  'SOURCE',
  'FORM',
  'INPUT',
  'BUTTON',
  'TEXTAREA',
  'SELECT',
])

const TAG_MAP: Record<string, string> = {
  B: 'strong',
  STRONG: 'strong',
  I: 'em',
  EM: 'em',
  U: 'u',
  S: 's',
  STRIKE: 's',
  DEL: 's',
  CODE: 'code',
  P: 'p',
  DIV: 'div',
  H1: 'h2',
  H2: 'h2',
  H3: 'h3',
  UL: 'ul',
  OL: 'ol',
  LI: 'li',
  BLOCKQUOTE: 'blockquote',
  BR: 'br',
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function styleFlags(style: string | null) {
  const css = (style ?? '').toLowerCase()
  return {
    underline: /text-decoration(?:-line)?\s*:[^;]*underline/.test(css),
    strike: /text-decoration(?:-line)?\s*:[^;]*line-through/.test(css),
    bold: /font-weight\s*:\s*(?:bold|bolder|[6-9]00)/.test(css),
    italic: /font-style\s*:\s*italic/.test(css),
  }
}

function sanitizeNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return escapeHtml(node.textContent ?? '')
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return ''

  const el = node as HTMLElement
  const tag = el.tagName.toUpperCase()
  if (DROP_WITH_CONTENT.has(tag)) return ''

  if (tag === 'BR') return '<br>'

  const mapped = TAG_MAP[tag]
  let inner = ''
  for (const child of Array.from(el.childNodes)) {
    inner += sanitizeNode(child)
  }

  if (!mapped) {
    // Unwrap unsupported inline wrappers (for example browser-generated spans)
    // but preserve meaningful formatting carried in their style attribute.
    const flags = styleFlags(el.getAttribute('style'))
    let wrapped = inner
    if (flags.bold) wrapped = `<strong>${wrapped}</strong>`
    if (flags.italic) wrapped = `<em>${wrapped}</em>`
    if (flags.underline) wrapped = `<u>${wrapped}</u>`
    if (flags.strike) wrapped = `<s>${wrapped}</s>`
    return wrapped
  }

  if (!inner) {
    return mapped === 'div' || mapped === 'p' ? `<${mapped}><br></${mapped}>` : ''
  }

  const flags = styleFlags(el.getAttribute('style'))
  let result = `<${mapped}>${inner}</${mapped}>`
  if (flags.bold && mapped !== 'strong') result = `<strong>${result}</strong>`
  if (flags.italic && mapped !== 'em') result = `<em>${result}</em>`
  if (flags.underline && mapped !== 'u') result = `<u>${result}</u>`
  if (flags.strike && mapped !== 's') result = `<s>${result}</s>`
  return result
}

export function sanitizeNoteHtml(html: string): string {
  if (!html || typeof DOMParser === 'undefined') return ''
  const doc = new DOMParser().parseFromString(html, 'text/html')
  let output = ''
  for (const child of Array.from(doc.body.childNodes)) {
    output += sanitizeNode(child)
  }
  return output.trim()
}

export function plainTextToHtml(text: string): string {
  if (!text) return ''
  return text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => `<div>${line ? escapeHtml(line) : '<br>'}</div>`)
    .join('')
}

export function richTextToPlain(html: string): string {
  if (!html || typeof DOMParser === 'undefined') return ''
  const clean = sanitizeNoteHtml(html)
  if (!clean) return ''
  const doc = new DOMParser().parseFromString(clean, 'text/html')
  const blockTags = new Set(['DIV', 'P', 'H1', 'H2', 'H3', 'LI', 'BLOCKQUOTE', 'UL', 'OL'])

  let out = ''
  const newline = () => {
    if (out && !out.endsWith('\n')) out += '\n'
  }

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      out += (node.textContent ?? '').replace(/\u00a0/g, ' ')
      return
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return
    const el = node as HTMLElement
    const tag = el.tagName.toUpperCase()

    if (tag === 'BR') {
      out += '\n'
      return
    }

    if (tag === 'LI') {
      const before = out.length
      for (const child of Array.from(el.childNodes)) walk(child)
      const itemText = out.slice(before).trimStart()
      const hasChecklistMark = /^[☐☑✅■□]/.test(itemText)
      if (itemText && !hasChecklistMark) {
        out = out.slice(0, before) + '• ' + out.slice(before)
      }
      newline()
      return
    }

    if (blockTags.has(tag)) {
      const isList = tag === 'UL' || tag === 'OL'
      if (!isList) newline()
      for (const child of Array.from(el.childNodes)) walk(child)
      if (!isList) newline()
      return
    }

    for (const child of Array.from(el.childNodes)) walk(child)
  }

  for (const child of Array.from(doc.body.childNodes)) walk(child)

  return out
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** Returns the initial editor HTML for a note (rich content or legacy plain text). */
export function noteEditorHtml(note: Pick<Note, 'content' | 'richContent'>): string {
  if (note.richContent) {
    const clean = sanitizeNoteHtml(note.richContent)
    if (clean) return clean
  }
  return plainTextToHtml(note.content)
}

/** Returns the readable plain text for a note, falling back for legacy records. */
export function notePlainText(note: Pick<Note, 'content' | 'richContent'>): string {
  if (note.richContent) {
    const plain = richTextToPlain(note.richContent)
    if (plain) return plain
  }
  return note.content
}

/** Single-line preview text for list rows and pinned cards. */
export function notePreviewText(note: Pick<Note, 'content' | 'richContent' | 'images'>): string {
  const plain = notePlainText(note).replace(/\s+/g, ' ').trim()
  if (plain) return plain
  const count = note.images?.length ?? 0
  if (count > 0) return count === 1 ? '1 photo' : `${count} photos`
  return 'Empty note'
}
