// Page metadata helpers. Cases: lib/seo.test.mjs
import { stripEmphasis } from './emphasis.mjs'

// The address the site is served from (decision 2: no www).
export const SITE = 'https://athenaeum-deipnon.com'

// Plain text for <meta name="description">: emphasis stars removed,
// whitespace collapsed, and cut to whole words within `max` characters
// (the ellipsis counts). A single word longer than that is hard-cut.
export function metaDescription(text, max = 160) {
  if (text === null || text === undefined) return ''
  const plain = stripEmphasis(String(text)).replace(/\s+/g, ' ').trim()
  if (plain.length <= max) return plain
  const room = max - 1 // leave one character for the ellipsis
  let cut = plain.slice(0, room)
  if (plain[room] !== ' ') {
    const lastSpace = cut.lastIndexOf(' ')
    if (lastSpace > 0) cut = cut.slice(0, lastSpace)
  }
  cut = cut.replace(/[\s,;:.\-–—]+$/, '')
  return cut + '…'
}

// JSON for a <script type="application/ld+json"> body. "<" and the two
// line-separator characters are escaped, so catalog text cannot close the
// script tag; JSON.parse reads the escapes back to the same text.
export function jsonLd(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}

// Absolute canonical URL for a path on this site. Encodes spaces and other
// characters once; an already-encoded path is not encoded twice.
export function canonical(path) {
  const p = path.startsWith('/') ? path : `/${path}`
  let decoded = p
  try { decoded = decodeURI(p) } catch { /* leave as given */ }
  return SITE + encodeURI(decoded)
}
